import { expect, test } from 'vitest'
import { normalize } from './normalize'

test('normalize ignore casse, accents et espaces', () => {
  expect(normalize('  Crème   Brûlée ')).toBe('creme brulee')
  expect(normalize('Œufs cocotte')).toBe('oeufs cocotte')
  expect(normalize('ÉTÉ')).toBe('ete')
})
