import { expect, test } from 'vitest'
import { dayLong, dayTitle, weekDays, weekLabel, whenLabel } from './planning'

const today = '2026-12-21'

test('weekLabel', () => {
  expect(weekLabel('2026-12-21', today)).toBe('Semaine du 21 au 27 déc.')
  expect(weekLabel('2026-12-28', today)).toBe('Semaine du 28 déc. au 3 janv.')
  expect(weekLabel('2027-01-04', today)).toBe('Semaine du 4 au 10 janv. 2027')
  expect(weekLabel('2026-06-01', today)).toBe('Semaine du 1er au 7 juin')
  expect(weekLabel('2025-12-22', today)).toBe('Semaine du 22 au 28 déc. 2025')
})

test('dayTitle, dayLong, weekDays', () => {
  expect(dayTitle('2026-12-21')).toBe('Lundi 21')
  expect(dayLong('2026-12-24', today)).toBe('Jeudi 24 décembre')
  expect(dayLong('2027-01-01', today)).toBe('Vendredi 1er janvier 2027')
  expect(weekDays('2026-12-28')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
})

test('whenLabel', () => {
  expect(whenLabel('2026-12-21', 'soir', today)).toBe('ce soir')
  expect(whenLabel('2026-12-22', 'midi', today)).toBe('demain midi')
  expect(whenLabel('2026-12-24', 'soir', today)).toBe('jeudi soir')
  expect(whenLabel('2026-12-28', 'midi', today)).toBe('le lundi 28 décembre à midi')
  expect(whenLabel('2026-12-14', 'soir', today)).toBe('le lundi 14 décembre au soir')
})
