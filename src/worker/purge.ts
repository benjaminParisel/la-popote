import { sql } from 'drizzle-orm'
import { TRASH_DAYS } from '../shared/types'
import type { Db } from './db'

/**
 * Efface définitivement les idées dans la corbeille depuis plus de 30 jours.
 * Les repas qui les référencent gardent leur nom en texte libre (historique du planning).
 */
export async function purgeTrash(db: Db, now = Date.now()): Promise<number> {
  const cutoff = now - TRASH_DAYS * 86_400_000
  const old = sql`(select id from ideas where deleted_at is not null and deleted_at < ${cutoff})`
  const [, , , gone] = await db.batch([
    db.run(sql`update meals set free_text = (select name from ideas where ideas.id = meals.idea_id), idea_id = null where idea_id in ${old}`),
    db.run(sql`delete from idea_criteria where idea_id in ${old}`),
    db.run(sql`delete from idea_tags where idea_id in ${old}`),
    db.run(sql`delete from ideas where deleted_at is not null and deleted_at < ${cutoff}`),
  ])
  return gone.rowsAffected
}
