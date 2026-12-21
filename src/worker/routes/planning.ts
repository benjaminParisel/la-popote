import { and, asc, between, eq, isNull } from 'drizzle-orm'
import { Hono } from 'hono'
import { displayName, type Meal, type Slot, type Week } from '../../shared/types'
import type { Db } from '../db'
import { bad, body, HttpError, isoDate, notFound, optText, type AppEnv } from '../http'
import { dayLabels, ideas, meals, users } from '../schema'

const slotOf = (v: unknown): Slot => {
  if (v !== 'midi' && v !== 'soir') throw bad('Moment invalide')
  return v
}

const TEMP_DATE = '0000-00-00'

async function loadMeals(db: Db, where: ReturnType<typeof and>): Promise<Meal[]> {
  const rows = await db
    .select({
      date: meals.date, slot: meals.slot, ideaId: meals.ideaId, freeText: meals.freeText, label: meals.label,
      updatedAt: meals.updatedAt, ideaName: ideas.name, ideaDeletedAt: ideas.deletedAt, email: users.email, firstName: users.firstName,
    })
    .from(meals)
    .leftJoin(ideas, eq(ideas.id, meals.ideaId))
    .innerJoin(users, eq(users.id, meals.createdBy))
    .where(where)
    .orderBy(asc(meals.date), asc(meals.slot))
  return rows.map(({ email, firstName, ideaDeletedAt, ...r }) => ({
    ...r,
    ideaDeleted: ideaDeletedAt !== null,
    createdByName: displayName({ email, firstName }),
  }))
}

const at = (date: string, slot: Slot) => and(eq(meals.date, date), eq(meals.slot, slot))

/** État attendu d'une case : undefined = pas de contrôle, null = vide, nombre = updatedAt du repas affiché. */
function expectedOf(v: unknown): number | null | undefined {
  if (v === undefined || v === '') return undefined
  if (v === null || v === 'null') return null
  const n = Number(v)
  if (!Number.isInteger(n)) throw bad('État attendu invalide')
  return n
}

/** 409 avec l'état actuel de la case : le client recharge au lieu d'écraser le choix d'un autre. */
const changed = async (db: Db, date: string, slot: Slot) =>
  new HttpError(409, 'Cette case a été modifiée entre-temps', { current: (await loadMeals(db, at(date, slot)))[0] ?? null })

/** Vide la case, en respectant l'état attendu. */
async function clearCell(db: Db, date: string, slot: Slot, expected: number | null | undefined) {
  if (expected === undefined) return void (await db.delete(meals).where(at(date, slot)))
  if (expected === null) {
    const [row] = await db.select({ id: meals.id }).from(meals).where(at(date, slot))
    if (row) throw await changed(db, date, slot)
    return
  }
  const gone = await db.delete(meals).where(and(at(date, slot), eq(meals.updatedAt, expected))).returning({ id: meals.id })
  if (!gone.length) throw await changed(db, date, slot)
}

export const planningRoutes = new Hono<AppEnv>()
  .get('/meals', async (c) => {
    const db = c.get('db')
    const from = isoDate(c.req.query('from'))
    const to = isoDate(c.req.query('to'))
    const [m, days] = await Promise.all([
      loadMeals(db, and(between(meals.date, from, to))),
      db.select().from(dayLabels).where(between(dayLabels.date, from, to)),
    ])
    return c.json<Week>({ meals: m, days })
  })

  /** Remplit (ou vide si tout est vide) la case date + moment. */
  .put('/meals/:date/:slot', async (c) => {
    const db = c.get('db')
    const date = isoDate(c.req.param('date'))
    const slot = slotOf(c.req.param('slot'))
    const b = await body(c.req)
    const freeText = optText(b.freeText, 'Repas', 120)
    const label = optText(b.label, 'Libellé', 120)
    const ideaId = b.ideaId == null ? null : Number(b.ideaId)
    if (ideaId !== null && freeText) throw bad('Une idée ou un texte libre, pas les deux')
    if (ideaId !== null) {
      const [idea] = await db.select({ id: ideas.id }).from(ideas).where(and(eq(ideas.id, ideaId), isNull(ideas.deletedAt)))
      if (!idea) throw bad('Idée inconnue')
    }
    const expected = expectedOf(b.expectedUpdatedAt)
    if (ideaId === null && !freeText && !label) {
      await clearCell(db, date, slot, expected)
      return c.body(null, 204)
    }
    const values = { ideaId, freeText, label, createdBy: c.get('user').id, updatedAt: Date.now() }
    if (expected === undefined) {
      await db.insert(meals).values({ date, slot, ...values }).onConflictDoUpdate({ target: [meals.date, meals.slot], set: values })
    } else {
      // Écriture conditionnelle en une seule requête : pas de fenêtre entre la vérification et l'écriture.
      const done =
        expected === null
          ? await db.insert(meals).values({ date, slot, ...values }).onConflictDoNothing().returning({ id: meals.id })
          : await db.update(meals).set(values).where(and(at(date, slot), eq(meals.updatedAt, expected))).returning({ id: meals.id })
      if (!done.length) throw await changed(db, date, slot)
    }
    return c.json<Meal>((await loadMeals(db, at(date, slot)))[0]!)
  })

  .delete('/meals/:date/:slot', async (c) => {
    await clearCell(c.get('db'), isoDate(c.req.param('date')), slotOf(c.req.param('slot')), expectedOf(c.req.query('expected')))
    return c.body(null, 204)
  })

  /** Déplace un repas ; si la case cible est occupée : 409, ou échange si `swap: true`. */
  .post('/meals/move', async (c) => {
    const db = c.get('db')
    const b = await body(c.req)
    const f = (b.from ?? {}) as Record<string, unknown>
    const t = (b.to ?? {}) as Record<string, unknown>
    const from = { date: isoDate(f.date), slot: slotOf(f.slot) }
    const to = { date: isoDate(t.date), slot: slotOf(t.slot) }
    if (from.date === to.date && from.slot === to.slot) return c.json({ swapped: false })
    const [src] = await db.select({ id: meals.id }).from(meals).where(at(from.date, from.slot))
    if (!src) throw notFound()
    const [dst] = await db.select({ id: meals.id }).from(meals).where(at(to.date, to.slot))
    if (!dst) {
      await db.update(meals).set({ ...to, updatedAt: Date.now() }).where(eq(meals.id, src.id))
      return c.json({ swapped: false })
    }
    if (b.swap !== true) throw new HttpError(409, 'Case occupée', { occupied: (await loadMeals(db, at(to.date, to.slot)))[0] })
    // Échange en trois temps, dans une seule transaction, pour respecter l'unicité (date, moment).
    const now = Date.now()
    await db.batch([
      db.update(meals).set({ date: TEMP_DATE }).where(eq(meals.id, src.id)),
      db.update(meals).set({ ...from, updatedAt: now }).where(eq(meals.id, dst.id)),
      db.update(meals).set({ ...to, updatedAt: now }).where(eq(meals.id, src.id)),
    ])
    return c.json({ swapped: true })
  })

  .put('/days/:date', async (c) => {
    const date = isoDate(c.req.param('date'))
    const label = optText((await body(c.req)).label, 'Libellé', 80)
    const db = c.get('db')
    if (!label) await db.delete(dayLabels).where(eq(dayLabels.date, date))
    else await db.insert(dayLabels).values({ date, label }).onConflictDoUpdate({ target: dayLabels.date, set: { label } })
    return c.json({ date, label })
  })

  .delete('/days/:date', async (c) => {
    await c.get('db').delete(dayLabels).where(eq(dayLabels.date, isoDate(c.req.param('date'))))
    return c.body(null, 204)
  })
