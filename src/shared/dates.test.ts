import { expect, test } from 'vitest'
import { addDays, mondayOf, nextEmptySlot } from './dates'

test('mondayOf et addDays', () => {
  expect(mondayOf('2026-12-21')).toBe('2026-12-21') // lundi
  expect(mondayOf('2026-12-27')).toBe('2026-12-21') // dimanche
  expect(mondayOf('2027-01-01')).toBe('2026-12-28')
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2027-03-28', 1)).toBe('2027-03-29') // passage à l'heure d'été
})

test('nextEmptySlot', () => {
  const morning = new Date(2026, 11, 21, 9)
  const evening = new Date(2026, 11, 21, 19)
  expect(nextEmptySlot(new Set(), morning)).toEqual({ date: '2026-12-21', slot: 'midi' })
  expect(nextEmptySlot(new Set(), evening)).toEqual({ date: '2026-12-21', slot: 'soir' })
  expect(nextEmptySlot(new Set(['2026-12-21:soir', '2026-12-22:midi']), evening)).toEqual({ date: '2026-12-22', slot: 'soir' })
})
