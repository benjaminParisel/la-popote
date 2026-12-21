// Libellés du planning (dates 'YYYY-MM-DD' en heure locale, voir dates.ts).
import { addDays, fromIso } from './dates'
import type { Meal, Slot } from './types'

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const dayNum = (d: Date) => (d.getDate() === 1 ? '1er' : String(d.getDate()))
const daysBetween = (a: string, b: string) => Math.round((fromIso(b).getTime() - fromIso(a).getTime()) / 86_400_000)

export const mealKey = (date: string, slot: Slot) => `${date}:${slot}`
export const slotName = (slot: Slot) => (slot === 'midi' ? 'Midi' : 'Soir')

/** Les 7 jours de la semaine commençant au lundi `monday`. */
export const weekDays = (monday: string): string[] => Array.from({ length: 7 }, (_, i) => addDays(monday, i))

/** « Lundi 21 » */
export const dayTitle = (iso: string) => {
  const d = fromIso(iso)
  return `${cap(DAYS[d.getDay()]!)} ${dayNum(d)}`
}

/** « Jeudi 24 décembre » (année ajoutée si ce n'est pas celle de `todayIso`). */
export const dayLong = (iso: string, todayIso: string) => {
  const d = fromIso(iso)
  const year = d.getFullYear() === fromIso(todayIso).getFullYear() ? '' : ` ${d.getFullYear()}`
  return `${dayTitle(iso)} ${MONTHS[d.getMonth()]}${year}`
}

/** « Semaine du 21 au 27 déc. », « Semaine du 28 déc. au 3 janv. » (+ année si la semaine commence une autre année que l'année en cours). */
export function weekLabel(monday: string, todayIso: string): string {
  const a = fromIso(monday)
  const b = fromIso(addDays(monday, 6))
  const year = a.getFullYear() === fromIso(todayIso).getFullYear() ? '' : ` ${b.getFullYear()}`
  const from = a.getMonth() === b.getMonth() ? dayNum(a) : `${dayNum(a)} ${MONTHS_SHORT[a.getMonth()]}`
  return `Semaine du ${from} au ${dayNum(b)} ${MONTHS_SHORT[b.getMonth()]}${year}`
}

/** Quand, vu d'aujourd'hui : « ce soir », « demain midi », « jeudi soir », « le jeudi 7 janvier au soir ». */
export function whenLabel(date: string, slot: Slot, todayIso: string): string {
  const n = daysBetween(todayIso, date)
  if (n === 0) return `ce ${slot}`
  if (n === 1) return `demain ${slot}`
  if (n === -1) return `hier ${slot}`
  if (n > 1 && n < 7) return `${DAYS[fromIso(date).getDay()]} ${slot}`
  return `le ${dayLong(date, todayIso).toLowerCase()} ${slot === 'midi' ? 'à midi' : 'au soir'}`
}

/** Ce qu'on mange : nom de l'idée, texte libre, ou rien (case avec seulement un libellé). */
export const mealTitle = (m: Pick<Meal, 'ideaName' | 'freeText'>) => m.ideaName ?? m.freeText ?? ''
