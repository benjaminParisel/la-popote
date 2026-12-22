import { bare, normalize } from './normalize'
import type { Idea } from './types'

export interface Filters {
  criteria: number[]
  tags: number[]
}

export const NO_FILTERS: Filters = { criteria: [], tags: [] }

/** critère → catégorie */
export type CategoryOf = ReadonlyMap<number, number>

/**
 * OU entre critères d'une même catégorie, ET entre catégories,
 * OU entre étiquettes, ET entre le groupe des étiquettes et les critères.
 */
export function matchesFilters(idea: Pick<Idea, 'criteria' | 'tags'>, f: Filters, categoryOf: CategoryOf): boolean {
  const groups = new Map<number, number[]>()
  for (const c of f.criteria) {
    const cat = categoryOf.get(c)
    if (cat === undefined) continue // critère supprimé entre-temps : ignoré
    ;(groups.get(cat) ?? groups.set(cat, []).get(cat)!).push(c)
  }
  for (const wanted of groups.values()) if (!wanted.some((c) => idea.criteria.includes(c))) return false
  return f.tags.length === 0 || f.tags.some((t) => idea.tags.includes(t))
}

/** Recherche par morceau de mot, sans casse ni accents, sur le nom et la note. */
export function matchesQuery(idea: Pick<Idea, 'name' | 'note'>, query: string): boolean {
  const q = normalize(query)
  return !q || normalize(idea.name).includes(q) || (!!idea.note && normalize(idea.note).includes(q))
}

export const filterIdeas = <T extends Idea>(ideas: T[], query: string, f: Filters, categoryOf: CategoryOf): T[] =>
  ideas.filter((i) => matchesFilters(i, f, categoryOf) && matchesQuery(i, query))

/** Idée au nom proche : même nom normalisé, ou l'un contient l'autre (à partir de 3 caractères). */
export function findSimilar<T extends Pick<Idea, 'id' | 'name'>>(name: string, ideas: T[], excludeId?: number): T | undefined {
  const n = normalize(name)
  if (n.length < 3) return undefined
  const others = ideas.filter((i) => i.id !== excludeId)
  return (
    others.find((i) => normalize(i.name) === n) ??
    others.find((i) => {
      const o = normalize(i.name)
      return o.includes(n) || n.includes(o)
    })
  )
}

/**
 * Idées éligibles au tirage : filtres de la liste (sans la recherche), où le type choisi
 * remplace les filtres de la catégorie du tirage (`type` null = « Tous »).
 */
export function drawPool<T extends Idea>(
  ideas: T[],
  f: Filters,
  categoryOf: CategoryOf,
  drawCategoryId: number | null,
  type: number | null,
): T[] {
  const criteria = f.criteria.filter((c) => drawCategoryId === null || categoryOf.get(c) !== drawCategoryId)
  if (type !== null) criteria.push(type)
  return filterIdeas(ideas, '', { criteria, tags: f.tags }, categoryOf)
}

/**
 * Type présélectionné (pas de « Tous ») : le seul critère de la catégorie du tirage filtré dans la liste,
 * sinon « Plat », sinon le premier type. null seulement s'il n'y a aucun type.
 */
export function preselectedType(
  f: Filters,
  categoryOf: CategoryOf,
  draw: { id: number; criteria: { id: number; name: string }[] } | null,
): number | null {
  if (!draw) return null
  // Seulement les critères proposés au tirage (onglets affichés).
  const offered = new Set(draw.criteria.map((c) => c.id))
  const ofDraw = f.criteria.filter((c) => categoryOf.get(c) === draw.id && offered.has(c))
  if (ofDraw.length === 1) return ofDraw[0]!
  return (draw.criteria.find((c) => bare(c.name) === 'plat') ?? draw.criteria[0])?.id ?? null
}

/** Tire une idée en évitant de reproposer immédiatement la précédente (sauf s'il n'y en a qu'une). */
export function pickRandom<T extends { id: number }>(pool: T[], previousId: number | null, rnd = Math.random): T | null {
  const choices = pool.length > 1 ? pool.filter((i) => i.id !== previousId) : pool
  return choices[Math.floor(rnd() * choices.length)] ?? null
}
