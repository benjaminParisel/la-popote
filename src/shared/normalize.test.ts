import { expect, test } from 'vitest'
import { bare, normalize } from './normalize'

test('normalize ignore casse, accents et espaces', () => {
  expect(normalize('  Crème   Brûlée ')).toBe('creme brulee')
  expect(normalize('Œufs cocotte')).toBe('oeufs cocotte')
  expect(normalize('ÉTÉ')).toBe('ete')
})

test('bare : emoji et ponctuation ignorés', () => {
  expect(bare('🍝 Plat')).toBe('plat')
  expect(bare('🍨Dessert')).toBe('dessert')
  expect(bare('#À tester !')).toBe('a tester')
  expect(bare('Rapide (-15 min)')).toBe('rapide 15 min')
})
