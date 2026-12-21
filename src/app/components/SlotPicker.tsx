import { useEffect, useState } from 'react'
import { mealTitle } from '../../shared/planning'
import { SLOTS, type Meal, type Slot, type Week } from '../../shared/types'
import { api } from '../api'
import { inputClass, Label } from '../ui'

/** Sélecteur segmenté (onglets Idée / Texte libre, Midi / Soir) : valeurs de la maquette 11. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: [T, string][]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid shrink-0 grid-cols-2 gap-1 rounded-3xl bg-pastille p-1">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`h-11 rounded-[20px] text-sm ${value === v ? 'bg-accent font-bold' : ''}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** Choix d'un jour (date native) et d'un moment. */
export function SlotPicker({ date, slot, onChange }: { date: string; slot: Slot; onChange: (date: string, slot: Slot) => void }) {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="slot-date">Jour</Label>
        <input id="slot-date" type="date" required value={date} onChange={(e) => e.target.value && onChange(e.target.value, slot)} className={inputClass} />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold">Moment</span>
        <Segmented label="Moment" value={slot} options={SLOTS.map((s) => [s, s === 'midi' ? 'Midi' : 'Soir'])} onChange={(s) => onChange(date, s)} />
      </div>
    </>
  )
}

/** Repas déjà présent dans la case (undefined pendant le chargement, null si vide). */
export function useSlotMeal(date: string, slot: Slot, enabled: boolean): Meal | null | undefined {
  const [week, setWeek] = useState<{ date: string; meals: Meal[] } | null>(null)
  useEffect(() => {
    if (!enabled || !date) return
    let live = true
    api<Week>('GET', `/meals?from=${date}&to=${date}`)
      .then((w) => live && setWeek({ date, meals: w.meals }))
      .catch(() => live && setWeek({ date, meals: [] }))
    return () => {
      live = false
    }
  }, [date, enabled])
  if (week?.date !== date) return undefined
  return week.meals.find((m) => m.slot === slot) ?? null
}

/** Avertissement « case occupée » sous le sélecteur. */
export function Occupied({ meal, children }: { meal: Meal; children: string }) {
  return (
    <p className="rounded-[14px] bg-filtre px-3.5 py-2.5 text-sm text-filtre-texte">
      Déjà prévu : <b>{mealTitle(meal) || meal.label}</b>. {children}
    </p>
  )
}
