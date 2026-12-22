import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { normalize } from '../../shared/normalize'
import { TAG_NAME_MAX, type Catalog, type Category, type Criterion, type Tag } from '../../shared/types'
import type { Db } from '../db'
import { bad, body, HttpError, idList, intParam, notFound, optText, reqText, type AppEnv } from '../http'
import { categories, criteria, ideaCriteria, ideaTags, tags } from '../schema'

const NAME_MAX = 60
/** Un emoji peut compter plusieurs caractères (drapeaux, familles, teintes de peau). */
const EMOJI_MAX = 16

async function loadCatalog(db: Db): Promise<Catalog> {
  const [cats, crits, tagRows] = await db.batch([
    db.select().from(categories).orderBy(asc(categories.position), asc(categories.id)),
    db
      .select({
        id: criteria.id, categoryId: criteria.categoryId, name: criteria.name, position: criteria.position, inDraw: criteria.inDraw,
        count: sql<number>`(select count(*) from idea_criteria l join ideas i on i.id = l.idea_id where l.criterion_id = criteria.id and i.deleted_at is null)`.mapWith(Number),
      })
      .from(criteria)
      .orderBy(asc(criteria.position), asc(criteria.id)),
    db
      .select({
        id: tags.id, name: tags.name,
        count: sql<number>`(select count(*) from idea_tags l join ideas i on i.id = l.idea_id where l.tag_id = tags.id and i.deleted_at is null)`.mapWith(Number),
      })
      .from(tags)
      .orderBy(asc(tags.nameNorm)),
  ])
  return {
    categories: cats.map(
      (c): Category => ({
        id: c.id, name: c.name, position: c.position, isDraw: c.isDraw, emoji: c.emoji,
        criteria: crits.filter((k): k is Criterion => k.categoryId === c.id),
      }),
    ),
    tags: tagRows satisfies Tag[],
  }
}

const reorder = async (db: Db, table: typeof categories | typeof criteria, raw: unknown) => {
  const ids = idList(raw, 'Ordre')
  if (!ids.length) return
  const [first, ...rest] = ids.map((id, i) => db.update(table).set({ position: i }).where(eq(table.id, id)))
  await db.batch([first!, ...rest])
}

export const catalogRoutes = new Hono<AppEnv>()
  .get('/catalog', async (c) => c.json<Catalog>(await loadCatalog(c.get('db'))))

  // --- Catégories
  .post('/categories', async (c) => {
    const b = await body(c.req)
    const name = reqText(b.name, 'Nom', NAME_MAX)
    const [row] = await c
      .get('db')
      .insert(categories)
      .values({ name, nameNorm: normalize(name), emoji: optText(b.emoji, 'Emoji', EMOJI_MAX), position: sql`(select coalesce(max(position), -1) + 1 from categories)` })
      .returning({ id: categories.id })
    return c.json({ id: row!.id }, 201)
  })
  .put('/categories/order', async (c) => {
    await reorder(c.get('db'), categories, (await body(c.req)).ids)
    return c.body(null, 204)
  })
  .patch('/categories/:id', async (c) => {
    const db = c.get('db')
    const id = intParam(c.req.param('id'))
    const b = await body(c.req)
    const [cat] = await db.select({ id: categories.id }).from(categories).where(eq(categories.id, id))
    if (!cat) throw notFound()
    if (b.name !== undefined) {
      const name = reqText(b.name, 'Nom', NAME_MAX)
      await db.update(categories).set({ name, nameNorm: normalize(name) }).where(eq(categories.id, id))
    }
    if (b.emoji !== undefined) await db.update(categories).set({ emoji: optText(b.emoji, 'Emoji', EMOJI_MAX) }).where(eq(categories.id, id))
    if (b.isDraw === true) {
      await db.batch([
        db.update(categories).set({ isDraw: false }).where(ne(categories.id, id)),
        db.update(categories).set({ isDraw: true }).where(eq(categories.id, id)),
      ])
    } else if (b.isDraw === false) {
      await db.update(categories).set({ isDraw: false }).where(eq(categories.id, id))
    }
    return c.body(null, 204)
  })
  .delete('/categories/:id', async (c) => {
    const db = c.get('db')
    const id = intParam(c.req.param('id'))
    const ofCat = db.select({ id: criteria.id }).from(criteria).where(eq(criteria.categoryId, id))
    const [, , gone] = await db.batch([
      db.delete(ideaCriteria).where(inArray(ideaCriteria.criterionId, ofCat)),
      db.delete(criteria).where(eq(criteria.categoryId, id)),
      db.delete(categories).where(eq(categories.id, id)).returning({ id: categories.id }),
    ])
    if (!gone.length) throw notFound()
    return c.body(null, 204)
  })

  // --- Critères
  .post('/criteria', async (c) => {
    const b = await body(c.req)
    const name = reqText(b.name, 'Nom', NAME_MAX)
    const categoryId = Number(b.categoryId)
    const db = c.get('db')
    const [cat] = await db.select({ id: categories.id }).from(categories).where(eq(categories.id, categoryId))
    if (!cat) throw bad('Catégorie inconnue')
    const [row] = await db
      .insert(criteria)
      .values({
        categoryId, name, nameNorm: normalize(name),
        position: sql`(select coalesce(max(position), -1) + 1 from criteria where category_id = ${categoryId})`,
      })
      .returning({ id: criteria.id })
    return c.json({ id: row!.id }, 201)
  })
  .put('/criteria/order', async (c) => {
    await reorder(c.get('db'), criteria, (await body(c.req)).ids)
    return c.body(null, 204)
  })
  .patch('/criteria/:id', async (c) => {
    const id = intParam(c.req.param('id'))
    const b = await body(c.req)
    const set: Partial<typeof criteria.$inferInsert> = {}
    if (b.name !== undefined) {
      const name = reqText(b.name, 'Nom', NAME_MAX)
      Object.assign(set, { name, nameNorm: normalize(name) })
    }
    if (b.inDraw !== undefined) {
      if (typeof b.inDraw !== 'boolean') throw bad('inDraw invalide')
      set.inDraw = b.inDraw
    }
    if (!Object.keys(set).length) throw bad('Rien à modifier')
    const done = await c.get('db').update(criteria).set(set).where(eq(criteria.id, id)).returning({ id: criteria.id })
    if (!done.length) throw notFound()
    return c.body(null, 204)
  })
  .delete('/criteria/:id', async (c) => {
    const db = c.get('db')
    const id = intParam(c.req.param('id'))
    const [, gone] = await db.batch([
      db.delete(ideaCriteria).where(eq(ideaCriteria.criterionId, id)),
      db.delete(criteria).where(eq(criteria.id, id)).returning({ id: criteria.id }),
    ])
    if (!gone.length) throw notFound()
    return c.body(null, 204)
  })

  // --- Étiquettes
  /** Renommer ; si le nom existe déjà : 409 avec la cible, ou fusion si `merge: true`. */
  .patch('/tags/:id', async (c) => {
    const db = c.get('db')
    const id = intParam(c.req.param('id'))
    const b = await body(c.req)
    const name = reqText(b.name, 'Nom', TAG_NAME_MAX)
    const nameNorm = normalize(name)
    const [tag] = await db.select().from(tags).where(eq(tags.id, id))
    if (!tag) throw notFound()
    const [other] = await db.select().from(tags).where(and(eq(tags.nameNorm, nameNorm), ne(tags.id, id)))
    if (!other) {
      await db.update(tags).set({ name, nameNorm }).where(eq(tags.id, id))
      return c.json({ id })
    }
    if (b.merge !== true) throw new HttpError(409, `L'étiquette « ${other.name} » existe déjà`, { target: { id: other.id, name: other.name } })
    await db.batch([
      db.run(sql`insert or ignore into idea_tags (idea_id, tag_id) select idea_id, ${other.id} from idea_tags where tag_id = ${id}`),
      db.delete(ideaTags).where(eq(ideaTags.tagId, id)),
      db.delete(tags).where(eq(tags.id, id)),
    ])
    return c.json({ id: other.id })
  })
  .delete('/tags/:id', async (c) => {
    const db = c.get('db')
    const id = intParam(c.req.param('id'))
    const [, gone] = await db.batch([
      db.delete(ideaTags).where(eq(ideaTags.tagId, id)),
      db.delete(tags).where(eq(tags.id, id)).returning({ id: tags.id }),
    ])
    if (!gone.length) throw notFound()
    return c.body(null, 204)
  })

