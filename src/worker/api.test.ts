import { createClient } from '@libsql/client'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, beforeEach, describe, expect, test } from 'vitest'
import type { Catalog, Idea, Me, Week } from '../shared/types'
import { createApp } from './app'
import type { Db, Env } from './db'
import { purgeTrash } from './purge'
import * as s from './schema'

const env: Env = { TURSO_DATABASE_URL: 'unused', ACCESS_TEAM_DOMAIN: 'equipe.cloudflareaccess.com', ACCESS_AUD: 'aud-popote' }
let db: Db
let sign: (claims: Record<string, unknown>, opts?: { aud?: string; iss?: string; exp?: string }) => Promise<string>
let app: ReturnType<typeof createApp>

beforeAll(async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'popote-')), 'test.db')
  db = drizzle(createClient({ url: `file:${file}` }), { schema: s })
  await migrate(db, { migrationsFolder: 'drizzle' })

  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' }
  const jwks = createLocalJWKSet({ keys: [jwk] })
  sign = (claims, o = {}) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setAudience(o.aud ?? env.ACCESS_AUD)
      .setIssuer(o.iss ?? `https://${env.ACCESS_TEAM_DOMAIN}`)
      .setIssuedAt()
      .setExpirationTime(o.exp ?? '1h')
      .sign(privateKey)
  app = createApp({ db: () => db, jwks: () => jwks })
})

beforeEach(async () => {
  for (const t of [s.meals, s.dayLabels, s.ideaCriteria, s.ideaTags, s.ideas, s.criteria, s.categories, s.tags, s.users]) await db.delete(t)
})

async function call<T = unknown>(method: string, path: string, body?: unknown, email = 'julie@exemple.fr') {
  const headers: Record<string, string> = { 'Cf-Access-Jwt-Assertion': await sign({ email }), 'X-Popote': '1' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await app.request(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }, env)
  const text = await res.text()
  return { status: res.status, data: (text ? JSON.parse(text) : null) as T }
}

/** Catalogue minimal : Type (Plat, Dessert) et Appareil (Four). */
async function seedCatalog() {
  const { data: t } = await call<{ id: number }>('POST', '/categories', { name: 'Type de plat' })
  const { data: a } = await call<{ id: number }>('POST', '/categories', { name: 'Appareil' })
  const plat = (await call<{ id: number }>('POST', '/criteria', { categoryId: t.id, name: 'Plat' })).data.id
  const dessert = (await call<{ id: number }>('POST', '/criteria', { categoryId: t.id, name: 'Dessert' })).data.id
  const four = (await call<{ id: number }>('POST', '/criteria', { categoryId: a.id, name: 'Four' })).data.id
  return { type: t.id, appareil: a.id, plat, dessert, four }
}

describe('authentification Access', () => {
  const raw = (headers: Record<string, string>) => app.request('/api/me', { headers }, env)

  test('sans jeton : 401', async () => {
    expect((await raw({})).status).toBe(401)
  })
  test('jeton valide : utilisateur créé à la première requête', async () => {
    const r = await call<Me>('GET', '/me', undefined, 'Lea@Exemple.fr')
    expect(r.status).toBe(200)
    expect(r.data).toMatchObject({ email: 'lea@exemple.fr', firstName: null, displayName: 'lea' })
    await call('GET', '/me', undefined, 'lea@exemple.fr')
    expect(await db.select().from(s.users)).toHaveLength(1)
  })
  test('mauvaise audience, mauvais émetteur, expiré, signature falsifiée : 401', async () => {
    for (const token of [
      await sign({ email: 'a@b.fr' }, { aud: 'autre-app' }),
      await sign({ email: 'a@b.fr' }, { iss: 'https://pirate.cloudflareaccess.com' }),
      await sign({ email: 'a@b.fr' }, { exp: '-1m' }),
      (await sign({ email: 'a@b.fr' })).slice(0, -4) + 'AAAA',
    ])
      expect((await raw({ 'Cf-Access-Jwt-Assertion': token })).status).toBe(401)
  })
  test("l'en-tête e-mail seul ne suffit pas", async () => {
    expect((await raw({ 'Cf-Access-Authenticated-User-Email': 'a@b.fr' })).status).toBe(401)
  })
  test('modifier son prénom', async () => {
    const r = await call<Me>('PATCH', '/me', { firstName: '  Julie ' })
    expect(r.data.displayName).toBe('Julie')
  })
})

describe('idées', () => {
  test('création avec critères et étiquettes créées à la volée, sans doublon accent/casse', async () => {
    const c = await seedCatalog()
    await call('POST', '/ideas', { name: 'A', criteria: [], tags: ['Fêtes'] })
    const r = await call<Idea>('POST', '/ideas', {
      name: ' Lasagnes ', criteria: [c.plat, c.four], tags: ['fetes', 'Entre amis', 'entre  AMIS'], note: 'Doubler la béchamel',
    })
    expect(r.status).toBe(201)
    expect(r.data).toMatchObject({ name: 'Lasagnes', createdByName: 'julie', note: 'Doubler la béchamel' })
    expect(r.data.criteria.sort()).toEqual([c.plat, c.four].sort())
    expect(r.data.tags).toHaveLength(2)
    expect(await db.select().from(s.tags)).toHaveLength(2)
    const [row] = await db.select().from(s.ideas).where(eq(s.ideas.id, r.data.id))
    expect(row).toMatchObject({ nameNorm: 'lasagnes', noteNorm: 'doubler la bechamel' })
  })

  test('validation', async () => {
    expect((await call('POST', '/ideas', { name: '  ', criteria: [], tags: [] })).status).toBe(400)
    expect((await call('POST', '/ideas', { name: 'x'.repeat(121), criteria: [], tags: [] })).status).toBe(400)
    expect((await call('POST', '/ideas', { name: 'x', criteria: [999], tags: [] })).status).toBe(400)
    expect((await call('POST', '/ideas', { name: 'x', criteria: [], tags: ['y'.repeat(41)] })).status).toBe(400)
  })

  test('liste : plus récentes en premier ; modification ; corbeille ; restauration', async () => {
    const a = (await call<Idea>('POST', '/ideas', { name: 'A', criteria: [], tags: [] })).data
    const b = (await call<Idea>('POST', '/ideas', { name: 'B', criteria: [], tags: [] })).data
    expect((await call<Idea[]>('GET', '/ideas')).data.map((i) => i.name)).toEqual(['B', 'A'])

    expect((await call<Idea>('PATCH', `/ideas/${a.id}`, { name: 'A2', criteria: [], tags: ['soir'] })).data).toMatchObject({ name: 'A2' })

    expect((await call('DELETE', `/ideas/${b.id}`, undefined, 'marc@exemple.fr')).status).toBe(204)
    expect((await call<Idea[]>('GET', '/ideas')).data.map((i) => i.name)).toEqual(['A2'])
    const trash = (await call<{ name: string; deletedByName: string }[]>('GET', '/trash')).data
    expect(trash).toMatchObject([{ name: 'B', deletedByName: 'marc' }])
    expect((await call('PATCH', `/ideas/${b.id}`, { name: 'X', criteria: [], tags: [] })).status).toBe(404)

    expect((await call('POST', `/ideas/${b.id}/restore`)).status).toBe(200)
    expect((await call<unknown[]>('GET', '/trash')).data).toHaveLength(0)
  })
})

describe('catalogue', () => {
  test('noms uniques sans casse ni accents', async () => {
    const c = await seedCatalog()
    expect((await call('POST', '/categories', { name: 'type de PLAT' })).status).toBe(409)
    expect((await call('POST', '/criteria', { categoryId: c.type, name: 'plat' })).status).toBe(409)
    expect((await call('POST', '/criteria', { categoryId: c.appareil, name: 'Plat' })).status).toBe(201) // autre catégorie
  })

  test("comptes, suppression d'un critère utilisé, d'une catégorie, ordre, catégorie du tirage", async () => {
    const c = await seedCatalog()
    const idea = (await call<Idea>('POST', '/ideas', { name: 'Gratin', criteria: [c.plat, c.four], tags: [] })).data
    let cat = (await call<Catalog>('GET', '/catalog')).data
    expect(cat.categories.map((k) => k.name)).toEqual(['Type de plat', 'Appareil'])
    expect(cat.categories[0]!.criteria.map((k) => [k.name, k.count])).toEqual([['Plat', 1], ['Dessert', 0]])

    await call('PUT', '/categories/order', { ids: [c.appareil, c.type] })
    await call('PATCH', `/categories/${c.type}`, { isDraw: true })
    await call('PATCH', `/categories/${c.appareil}`, { isDraw: true })
    cat = (await call<Catalog>('GET', '/catalog')).data
    expect(cat.categories.map((k) => [k.name, k.isDraw])).toEqual([['Appareil', true], ['Type de plat', false]])

    // Critère retiré du tirage, puis remis.
    await call('PATCH', `/criteria/${c.plat}`, { inDraw: false })
    expect((await call<Catalog>('GET', '/catalog')).data.categories[1]!.criteria.find((k) => k.id === c.plat)).toMatchObject({ name: 'Plat', inDraw: false })
    expect((await call('PATCH', `/criteria/${c.plat}`, { inDraw: 'non' })).status).toBe(400)
    await call('PATCH', `/criteria/${c.plat}`, { inDraw: true })

    // Emoji de la carte : choisi, modifié sans toucher au nom, effacé.
    await call('PATCH', `/categories/${c.type}`, { emoji: ' 🍽️ ' })
    expect((await call<Catalog>('GET', '/catalog')).data.categories[1]).toMatchObject({ name: 'Type de plat', emoji: '🍽️' })
    await call('PATCH', `/categories/${c.type}`, { emoji: '' })
    expect((await call<Catalog>('GET', '/catalog')).data.categories[1]!.emoji).toBeNull()
    expect((await call('PATCH', `/categories/${c.type}`, { emoji: 'x'.repeat(17) })).status).toBe(400)

    await call('DELETE', `/criteria/${c.four}`)
    expect((await call<Idea[]>('GET', '/ideas')).data[0]!.criteria).toEqual([c.plat])
    await call('DELETE', `/categories/${c.type}`)
    expect((await call<Idea[]>('GET', '/ideas')).data[0]).toMatchObject({ id: idea.id, criteria: [] })
    expect((await call<Catalog>('GET', '/catalog')).data.categories).toHaveLength(1)
  })

  test('étiquettes : renommage, conflit, fusion, suppression', async () => {
    await call('POST', '/ideas', { name: 'A', criteria: [], tags: ['soir', 'week-end'] })
    await call('POST', '/ideas', { name: 'B', criteria: [], tags: ['Soirée'] })
    const tags = (await call<Catalog>('GET', '/catalog')).data.tags
    const id = (n: string) => tags.find((t) => t.name === n)!.id

    const conflict = await call<{ target: { name: string } }>('PATCH', `/tags/${id('Soirée')}`, { name: 'SOIR' })
    expect(conflict.status).toBe(409)
    expect(conflict.data.target.name).toBe('soir')

    expect((await call('PATCH', `/tags/${id('Soirée')}`, { name: 'soir', merge: true })).status).toBe(200)
    let after = (await call<Catalog>('GET', '/catalog')).data.tags
    expect(after.map((t) => [t.name, t.count])).toEqual([['soir', 2], ['week-end', 1]])

    await call('PATCH', `/tags/${id('week-end')}`, { name: 'Week-end' })
    await call('DELETE', `/tags/${id('soir')}`)
    after = (await call<Catalog>('GET', '/catalog')).data.tags
    expect(after.map((t) => t.name)).toEqual(['Week-end'])
    expect((await call<Idea[]>('GET', '/ideas')).data.every((i) => !i.tags.includes(id('soir')))).toBe(true)
  })
})

describe('planning', () => {
  const week = async () => (await call<Week>('GET', '/meals?from=2026-12-21&to=2026-12-27')).data

  test('une case par date et moment ; idée et texte libre exclusifs ; vider', async () => {
    const idea = (await call<Idea>('POST', '/ideas', { name: 'Saumon', criteria: [], tags: [] })).data
    expect((await call('PUT', '/meals/2026-12-21/soir', { ideaId: idea.id, label: 'Avec Paul' })).status).toBe(200)
    expect((await call('PUT', '/meals/2026-12-21/soir', { freeText: 'Restes' })).status).toBe(200) // remplace
    expect((await week()).meals).toMatchObject([{ date: '2026-12-21', slot: 'soir', ideaId: null, freeText: 'Restes', label: null }])
    expect((await call('PUT', '/meals/2026-12-21/soir', { ideaId: idea.id, freeText: 'x' })).status).toBe(400)
    expect((await call('PUT', '/meals/2026-12-21/brunch', { freeText: 'x' })).status).toBe(400)
    await call('PUT', '/meals/2026-12-22/midi', { label: 'Repas sans menu' }) // libellé seul : la case existe
    expect((await week()).meals).toHaveLength(2)
    await call('PUT', '/meals/2026-12-22/midi', {}) // tout vide : la case disparaît
    await call('DELETE', '/meals/2026-12-21/soir')
    expect((await week()).meals).toHaveLength(0)
  })

  test('déplacer, puis échanger si la case est occupée', async () => {
    await call('PUT', '/meals/2026-12-21/midi', { freeText: 'Resto' })
    await call('PUT', '/meals/2026-12-23/soir', { freeText: 'Chez mamie', label: 'Noël' })
    expect((await call('POST', '/meals/move', { from: { date: '2026-12-21', slot: 'midi' }, to: { date: '2026-12-22', slot: 'soir' } })).data).toEqual({ swapped: false })

    const move = { from: { date: '2026-12-22', slot: 'soir' }, to: { date: '2026-12-23', slot: 'soir' } }
    const occupied = await call<{ occupied: { freeText: string } }>('POST', '/meals/move', move)
    expect(occupied.status).toBe(409)
    expect(occupied.data.occupied.freeText).toBe('Chez mamie')

    expect((await call('POST', '/meals/move', { ...move, swap: true })).data).toEqual({ swapped: true })
    expect((await week()).meals.map((m) => [m.date, m.slot, m.freeText, m.label])).toEqual([
      ['2026-12-22', 'soir', 'Chez mamie', 'Noël'],
      ['2026-12-23', 'soir', 'Resto', null],
    ])
  })

  test('libellés de jours', async () => {
    await call('PUT', '/days/2026-12-24', { label: 'Réveillon' })
    await call('PUT', '/days/2026-12-24', { label: 'Réveillon de Noël' })
    expect((await week()).days).toEqual([{ date: '2026-12-24', label: 'Réveillon de Noël' }])
    await call('DELETE', '/days/2026-12-24')
    expect((await week()).days).toEqual([])
  })

  test('idée à la corbeille : nom affiché barré ; repas à venir signalés', async () => {
    const idea = (await call<Idea>('POST', '/ideas', { name: 'Saumon', criteria: [], tags: [] })).data
    await call('PUT', '/meals/2026-12-20/soir', { ideaId: idea.id })
    await call('PUT', '/meals/2026-12-24/soir', { ideaId: idea.id })
    expect((await call('GET', `/ideas/${idea.id}/upcoming?from=2026-12-21`)).data).toEqual([{ date: '2026-12-24', slot: 'soir' }])
    await call('DELETE', `/ideas/${idea.id}`)
    expect((await week()).meals[0]).toMatchObject({ ideaName: 'Saumon', ideaDeleted: true })
    expect((await call('PUT', '/meals/2026-12-25/soir', { ideaId: idea.id })).status).toBe(400) // pas d'idée supprimée
  })
})

test('purge à 30 jours : le nom est recopié en texte libre dans les repas', async () => {
  const { id: uid } = (await db.insert(s.users).values({ email: 'a@b.fr' }).returning())[0]!
  const now = Date.UTC(2026, 11, 21)
  const day = 86_400_000
  const ins = (name: string, deletedAt: number | null) =>
    db.insert(s.ideas).values({ name, nameNorm: name.toLowerCase(), createdBy: uid, deletedAt }).returning().then((r) => r[0]!.id)
  const old = await ins('Vieille', now - 31 * day)
  const recent = await ins('Récente', now - 29 * day)
  const alive = await ins('Vivante', null)
  const [t] = await db.insert(s.tags).values({ name: 'x', nameNorm: 'x' }).returning()
  await db.insert(s.ideaTags).values({ ideaId: old, tagId: t!.id })
  await db.insert(s.meals).values([
    { date: '2026-11-01', slot: 'soir', ideaId: old, label: 'Avec Paul', createdBy: uid },
    { date: '2026-11-02', slot: 'soir', ideaId: recent, createdBy: uid },
  ])

  expect(await purgeTrash(db, now)).toBe(1)
  expect((await db.select().from(s.ideas)).map((i) => i.id).sort()).toEqual([recent, alive].sort())
  expect(await db.select().from(s.ideaTags)).toEqual([])
  const m = await db.select().from(s.meals).orderBy(s.meals.date)
  expect(m.map((x) => [x.ideaId, x.freeText, x.label])).toEqual([
    [null, 'Vieille', 'Avec Paul'],
    [recent, null, null],
  ])
})

describe('durcissement', () => {
  test("CSRF : écriture refusée sans l'en-tête X-Popote ou sans corps JSON", async () => {
    const jwt = await sign({ email: 'a@b.fr' })
    const post = (headers: Record<string, string>) =>
      app.request('/api/ideas', { method: 'POST', headers: { 'Cf-Access-Jwt-Assertion': jwt, ...headers }, body: '{"name":"x","criteria":[],"tags":[]}' }, env)
    expect((await post({ 'Content-Type': 'application/json' })).status).toBe(403)
    expect((await post({ 'Content-Type': 'text/plain', 'X-Popote': '1' })).status).toBe(400)
    expect((await post({ 'Content-Type': 'application/json', 'X-Popote': '1' })).status).toBe(201)
  })

  test('dates impossibles refusées', async () => {
    expect((await call('PUT', '/meals/2026-02-31/midi', { freeText: 'x' })).status).toBe(400)
    expect((await call('GET', '/meals?from=2026-13-01&to=2026-13-07')).status).toBe(400)
  })

  test("planning : pas d'écrasement silencieux entre deux personnes", async () => {
    // A et B voient la case vide ; A remplit, B tente de remplir : 409 avec l'état actuel.
    const a = await call<{ updatedAt: number }>('PUT', '/meals/2026-12-26/soir', { freeText: 'Raclette', expectedUpdatedAt: null })
    expect(a.status).toBe(200)
    const b = await call<{ current: { freeText: string } }>('PUT', '/meals/2026-12-26/soir', { freeText: 'Pizza', expectedUpdatedAt: null }, 'b@x.fr')
    expect(b.status).toBe(409)
    expect(b.data.current.freeText).toBe('Raclette')
    // Modification avec le bon état : OK ; avec un état périmé : 409.
    const a2 = await call<{ updatedAt: number }>('PUT', '/meals/2026-12-26/soir', { freeText: 'Raclette', label: 'Avec Paul', expectedUpdatedAt: a.data.updatedAt })
    expect(a2.status).toBe(200)
    expect((await call('PUT', '/meals/2026-12-26/soir', { freeText: 'Pizza', expectedUpdatedAt: a.data.updatedAt - 1 })).status).toBe(409)
    // Vider avec un état périmé : 409, la case reste.
    expect((await call('DELETE', `/meals/2026-12-26/soir?expected=${a.data.updatedAt - 1}`)).status).toBe(409)
    expect((await call('DELETE', `/meals/2026-12-26/soir?expected=${a2.data.updatedAt}`)).status).toBe(204)
    expect((await call<Week>('GET', '/meals?from=2026-12-26&to=2026-12-26')).data.meals).toEqual([])
  })

  test("modification d'une idée : champs et liens ensemble", async () => {
    const c = await seedCatalog()
    const i = (await call<Idea>('POST', '/ideas', { name: 'A', criteria: [c.plat], tags: ['x'] })).data
    // Critère inconnu : rien n'est modifié (ni le nom, ni les liens).
    expect((await call('PATCH', `/ideas/${i.id}`, { name: 'B', criteria: [999], tags: [] })).status).toBe(400)
    expect((await call<Idea[]>('GET', '/ideas')).data[0]).toMatchObject({ name: 'A', criteria: [c.plat] })
  })
})
