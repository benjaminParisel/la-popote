import { and, asc, desc, eq, gte, inArray, isNotNull, isNull } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { Hono } from 'hono'
import { normalize } from '../../shared/normalize'
import { displayName, IDEA_NAME_MAX, TAG_NAME_MAX, type Idea, type Slot, type TrashedIdea } from '../../shared/types'
import type { Db } from '../db'
import { bad, body, idList, intParam, isoDate, notFound, optText, reqText, type AppEnv } from '../http'
import { criteria, ideaCriteria, ideas, ideaTags, meals, tags, users } from '../schema'

/** Identifiants des étiquettes nommées, créées si besoin (unicité sans casse ni accents). */
async function tagIds(db: Db, raw: unknown): Promise<number[]> {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) throw bad('Étiquettes invalides')
  const byNorm = new Map<string, string>()
  for (const v of raw) {
    const name = reqText(v, 'Étiquette', TAG_NAME_MAX)
    byNorm.set(normalize(name), name)
  }
  if (!byNorm.size) return []
  await db
    .insert(tags)
    .values([...byNorm].map(([nameNorm, name]) => ({ name, nameNorm })))
    .onConflictDoNothing()
  const rows = await db.select({ id: tags.id }).from(tags).where(inArray(tags.nameNorm, [...byNorm.keys()]))
  return rows.map((r) => r.id)
}

async function parseIdea(db: Db, raw: Record<string, unknown>) {
  const name = reqText(raw.name, 'Nom', IDEA_NAME_MAX)
  const note = optText(raw.note, 'Note')
  const crit = idList(raw.criteria, 'Critères')
  if (crit.length) {
    const found = await db.select({ id: criteria.id }).from(criteria).where(inArray(criteria.id, crit))
    if (found.length !== crit.length) throw bad('Critère inconnu')
  }
  return {
    fields: { name, nameNorm: normalize(name), origin: optText(raw.origin, 'Origine', 2000), note, noteNorm: note && normalize(note) },
    criteria: crit,
    tags: await tagIds(db, raw.tags),
  }
}

/** Requêtes qui remplacent les liens d'une idée (à exécuter dans un batch, donc une transaction). */
const linkStatements = (db: Db, ideaId: number, crit: number[], tagList: number[]) =>
  [
    db.delete(ideaCriteria).where(eq(ideaCriteria.ideaId, ideaId)),
    db.delete(ideaTags).where(eq(ideaTags.ideaId, ideaId)),
    ...(crit.length ? [db.insert(ideaCriteria).values(crit.map((criterionId) => ({ ideaId, criterionId })))] : []),
    ...(tagList.length ? [db.insert(ideaTags).values(tagList.map((tagId) => ({ ideaId, tagId })))] : []),
  ] as const

async function loadIdeas(db: Db, id?: number): Promise<Idea[]> {
  const where = id ? and(isNull(ideas.deletedAt), eq(ideas.id, id)) : isNull(ideas.deletedAt)
  const [rows, ic, it] = await db.batch([
    db
      .select({
        id: ideas.id, name: ideas.name, origin: ideas.origin, note: ideas.note,
        createdAt: ideas.createdAt, updatedAt: ideas.updatedAt, email: users.email, firstName: users.firstName,
      })
      .from(ideas)
      .innerJoin(users, eq(users.id, ideas.createdBy))
      .where(where)
      .orderBy(desc(ideas.createdAt), desc(ideas.id)),
    db.select().from(ideaCriteria).where(id ? eq(ideaCriteria.ideaId, id) : undefined),
    db.select().from(ideaTags).where(id ? eq(ideaTags.ideaId, id) : undefined),
  ])
  const group = (links: { ideaId: number; v: number }[]) => {
    const m = new Map<number, number[]>()
    for (const l of links) (m.get(l.ideaId) ?? m.set(l.ideaId, []).get(l.ideaId)!).push(l.v)
    return m
  }
  const crit = group(ic.map((l) => ({ ideaId: l.ideaId, v: l.criterionId })))
  const tg = group(it.map((l) => ({ ideaId: l.ideaId, v: l.tagId })))
  return rows.map(({ email, firstName, ...r }) => ({
    ...r,
    createdByName: displayName({ email, firstName }),
    criteria: crit.get(r.id) ?? [],
    tags: tg.get(r.id) ?? [],
  }))
}

const deleter = alias(users, 'deleter')

export const ideasRoutes = new Hono<AppEnv>()
  .get('/', async (c) => c.json<Idea[]>(await loadIdeas(c.get('db'))))

  .post('/', async (c) => {
    const db = c.get('db')
    const p = await parseIdea(db, await body(c.req))
    const [row] = await db.insert(ideas).values({ ...p.fields, createdBy: c.get('user').id }).returning({ id: ideas.id })
    try {
      await db.batch(linkStatements(db, row!.id, p.criteria, p.tags))
    } catch (e) {
      // Pas d'idée à moitié créée : sinon un nouvel essai produirait un doublon sans critères.
      await db.delete(ideas).where(eq(ideas.id, row!.id))
      throw e
    }
    return c.json<Idea>((await loadIdeas(db, row!.id))[0]!, 201)
  })

  .patch('/:id', async (c) => {
    const db = c.get('db')
    const id = intParam(c.req.param('id'))
    const p = await parseIdea(db, await body(c.req))
    const [exists] = await db.select({ id: ideas.id }).from(ideas).where(and(eq(ideas.id, id), isNull(ideas.deletedAt)))
    if (!exists) throw notFound()
    // Champs et liens dans une seule transaction.
    await db.batch([db.update(ideas).set({ ...p.fields, updatedAt: Date.now() }).where(eq(ideas.id, id)), ...linkStatements(db, id, p.criteria, p.tags)])
    return c.json<Idea>((await loadIdeas(db, id))[0]!)
  })

  .delete('/:id', async (c) => {
    const id = intParam(c.req.param('id'))
    const done = await c
      .get('db')
      .update(ideas)
      .set({ deletedAt: Date.now(), deletedBy: c.get('user').id })
      .where(and(eq(ideas.id, id), isNull(ideas.deletedAt)))
      .returning({ id: ideas.id })
    if (!done.length) throw notFound()
    return c.body(null, 204)
  })

  .post('/:id/restore', async (c) => {
    const db = c.get('db')
    const id = intParam(c.req.param('id'))
    const done = await db
      .update(ideas)
      .set({ deletedAt: null, deletedBy: null })
      .where(and(eq(ideas.id, id), isNotNull(ideas.deletedAt)))
      .returning({ id: ideas.id })
    if (!done.length) throw notFound()
    return c.json<Idea>((await loadIdeas(db, id))[0]!)
  })

  /** Repas à venir qui utilisent l'idée (pour la confirmation de suppression). */
  .get('/:id/upcoming', async (c) => {
    const id = intParam(c.req.param('id'))
    const from = isoDate(c.req.query('from'))
    const rows = await c
      .get('db')
      .select({ date: meals.date, slot: meals.slot })
      .from(meals)
      .where(and(eq(meals.ideaId, id), gte(meals.date, from)))
      .orderBy(asc(meals.date), asc(meals.slot))
    return c.json<{ date: string; slot: Slot }[]>(rows)
  })

export const trashRoutes = new Hono<AppEnv>().get('/', async (c) => {
  const rows = await c
    .get('db')
    .select({ id: ideas.id, name: ideas.name, deletedAt: ideas.deletedAt, email: deleter.email, firstName: deleter.firstName })
    .from(ideas)
    .leftJoin(deleter, eq(deleter.id, ideas.deletedBy))
    .where(isNotNull(ideas.deletedAt))
    .orderBy(desc(ideas.deletedAt))
  return c.json<TrashedIdea[]>(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      deletedAt: r.deletedAt!,
      deletedByName: r.email ? displayName({ email: r.email, firstName: r.firstName }) : '?',
    })),
  )
})
