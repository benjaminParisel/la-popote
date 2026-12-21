import { count } from 'drizzle-orm'
import type { LibSQLDatabase } from 'drizzle-orm/libsql'
import { normalize } from '../src/shared/normalize'
import * as s from '../src/worker/schema'

// Critères et étiquettes par défaut (liste définitive du propriétaire, 21/12/2026).
export const CATEGORIES: [string, string[]][] = [
  ['Type de plat', ['Apéro', 'Entrée', 'Plat', 'Dessert']],
  ['Appareil', ['Four', 'Air Fryer', 'Cookomix', 'Plaque', 'Barbecue']],
  ['Temps', ['Rapide (-15 min)', 'Moyen', 'Long (+30 min)']],
  ['Régime', ['Végétarien', 'Sans gluten', 'Léger', 'Lourd']],
  ['Saison', ['Printemps', 'Été', 'Hiver', 'Automne']],
]
export const DRAW_CATEGORY = 'Type de plat'
export const EMOJIS: Record<string, string> = { 'Type de plat': '🍽️', Appareil: '🍳', Temps: '⏳', Régime: '🥗', Saison: '🌸' }
export const TAGS = ['Soir', 'Entre amis', 'Fête', 'à tester']

/** Insère catégories, critères et étiquettes par défaut si la base n'en a aucun. Renvoie false si déjà initialisée. */
export async function insertDefaults(db: LibSQLDatabase<typeof s>): Promise<boolean> {
  const [{ n }] = (await db.select({ n: count() }).from(s.categories)) as [{ n: number }]
  if (n > 0) return false
  for (const [i, [name, crits]] of CATEGORIES.entries()) {
    const [cat] = await db
      .insert(s.categories)
      .values({ name, nameNorm: normalize(name), position: i, isDraw: name === DRAW_CATEGORY, emoji: EMOJIS[name] ?? null })
      .returning()
    await db.insert(s.criteria).values(crits.map((c, j) => ({ categoryId: cat!.id, name: c, nameNorm: normalize(c), position: j })))
  }
  await db.insert(s.tags).values(TAGS.map((t) => ({ name: t, nameNorm: normalize(t) }))).onConflictDoNothing()
  return true
}
