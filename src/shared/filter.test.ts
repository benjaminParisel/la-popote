import { describe, expect, test } from 'vitest'
import { drawPool, filterIdeas, findSimilar, matchesQuery, pickRandom, preselectedType } from './filter'
import type { Idea } from './types'

// Catégories : 1 = Type (Plat 10, Dessert 11), 2 = Appareil (Four 20, Air fryer 21)
const categoryOf = new Map([
  [10, 1],
  [11, 1],
  [20, 2],
  [21, 2],
])
const idea = (id: number, name: string, criteria: number[], tags: number[] = [], note: string | null = null): Idea => ({
  id, name, note, criteria, tags, origin: null, createdByName: 'x', createdAt: 0, updatedAt: 0,
})
const ideas = [
  idea(1, 'Poulet curry', [10, 21], [100]),
  idea(2, 'Crème brûlée', [11, 20], [101], 'Cassonade'),
  idea(3, 'Saumon', [10, 20, 21]),
  idea(4, 'Gratin', [10, 20], [100, 101]),
]
const ids = (l: Idea[]) => l.map((i) => i.id)

describe('filtres', () => {
  test('OU dans une catégorie', () => {
    expect(ids(filterIdeas(ideas, '', { criteria: [20, 21], tags: [] }, categoryOf))).toEqual([1, 2, 3, 4])
  })
  test('ET entre catégories', () => {
    expect(ids(filterIdeas(ideas, '', { criteria: [21, 10], tags: [] }, categoryOf))).toEqual([1, 3])
  })
  test('étiquettes : OU entre elles, ET avec les critères', () => {
    expect(ids(filterIdeas(ideas, '', { criteria: [], tags: [100, 101] }, categoryOf))).toEqual([1, 2, 4])
    expect(ids(filterIdeas(ideas, '', { criteria: [10], tags: [100, 101] }, categoryOf))).toEqual([1, 4])
  })
  test('recherche combinée aux filtres', () => {
    expect(ids(filterIdeas(ideas, 'gra', { criteria: [10], tags: [] }, categoryOf))).toEqual([4])
  })
})

test('recherche sans casse ni accents, par morceau, nom et note', () => {
  expect(matchesQuery(ideas[1]!, 'creme brulee')).toBe(true)
  expect(matchesQuery(ideas[0]!, 'poul')).toBe(true)
  expect(matchesQuery(ideas[1]!, 'CASSO')).toBe(true)
  expect(matchesQuery(ideas[0]!, 'saumon')).toBe(false)
})

test('doublons', () => {
  const list = [{ id: 1, name: 'Lasagnes bolo' }, { id: 2, name: 'Crème brûlée' }]
  expect(findSimilar('lasagnes', list)?.id).toBe(1) // l'un contient l'autre
  expect(findSimilar('CREME BRULEE', list)?.id).toBe(2) // même nom normalisé
  expect(findSimilar('Lasagnes bolo maison', list)?.id).toBe(1)
  expect(findSimilar('Lasagnes bolo', list, 1)).toBeUndefined() // en modification : pas soi-même
  expect(findSimilar('la', list)).toBeUndefined()
})

describe('au hasard', () => {
  test('le type remplace les filtres de la catégorie du tirage ; les autres filtres restent', () => {
    const f = { criteria: [11, 21], tags: [] } // Dessert + Air fryer dans la liste
    expect(ids(drawPool(ideas, f, categoryOf, 1, 10))).toEqual([1, 3]) // Plat + Air fryer
    expect(ids(drawPool(ideas, f, categoryOf, 1, null))).toEqual([1, 3]) // Tous + Air fryer
    expect(ids(drawPool(ideas, { criteria: [], tags: [101] }, categoryOf, 1, 11))).toEqual([2])
  })
  test('sans catégorie du tirage', () => {
    expect(ids(drawPool(ideas, { criteria: [20], tags: [] }, categoryOf, null, null))).toEqual([2, 3, 4])
  })
  test('type présélectionné : le seul type filtré, sinon « Plat », sinon le premier', () => {
    const draw = { id: 1, criteria: [{ id: 11, name: 'Dessert' }, { id: 10, name: 'Plat' }] }
    expect(preselectedType({ criteria: [11, 21], tags: [] }, categoryOf, draw)).toBe(11)
    expect(preselectedType({ criteria: [10, 11], tags: [] }, categoryOf, draw)).toBe(10)
    expect(preselectedType({ criteria: [], tags: [] }, categoryOf, draw)).toBe(10)
    expect(preselectedType({ criteria: [], tags: [] }, categoryOf, { id: 1, criteria: [{ id: 11, name: 'Dessert' }] })).toBe(11)
    expect(preselectedType({ criteria: [], tags: [] }, categoryOf, null)).toBeNull()
    // Type filtré mais retiré du tirage : ignoré, on retombe sur « Plat ».
    expect(preselectedType({ criteria: [11], tags: [] }, categoryOf, { id: 1, criteria: [{ id: 10, name: 'Plat' }] })).toBe(10)
    // « Plat » reconnu malgré un emoji dans le nom.
    expect(preselectedType({ criteria: [], tags: [] }, categoryOf, { id: 1, criteria: [{ id: 11, name: 'Apéro' }, { id: 10, name: '🍝 Plat' }] })).toBe(10)
  })
  test('ne repropose pas la même idée', () => {
    const pool = [{ id: 1 }, { id: 2 }]
    for (let i = 0; i < 20; i++) expect(pickRandom(pool, 1)?.id).toBe(2)
    expect(pickRandom([{ id: 1 }], 1)?.id).toBe(1)
    expect(pickRandom([], null)).toBeNull()
  })
})
