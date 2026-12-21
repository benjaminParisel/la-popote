// Dates de planning au format 'YYYY-MM-DD', calculées en heure locale (pas d'UTC : un repas est un jour du calendrier).

const pad = (n: number) => String(n).padStart(2, '0')

export const toIso = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const fromIso = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

export const addDays = (iso: string, n: number): string => {
  const d = fromIso(iso)
  d.setDate(d.getDate() + n)
  return toIso(d)
}

/** Lundi de la semaine contenant `iso`. */
export const mondayOf = (iso: string): string => addDays(iso, -((fromIso(iso).getDay() + 6) % 7))

export const today = (): string => toIso(new Date())

/**
 * Prochaine case vide à partir d'aujourd'hui (pour « Planifier »).
 * Le midi du jour est sauté à partir de 14 h. `taken` contient des clés 'YYYY-MM-DD:midi|soir'.
 */
export function nextEmptySlot(taken: ReadonlySet<string>, now = new Date()): { date: string; slot: 'midi' | 'soir' } {
  const start = toIso(now)
  for (let i = 0; i < 366; i++) {
    const date = addDays(start, i)
    for (const slot of ['midi', 'soir'] as const) {
      if (i === 0 && slot === 'midi' && now.getHours() >= 14) continue
      if (!taken.has(`${date}:${slot}`)) return { date, slot }
    }
  }
  return { date: start, slot: 'soir' }
}
