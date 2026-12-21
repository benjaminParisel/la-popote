import { useEffect, useRef, useState, type FormEvent, type TouchEvent } from 'react'
import { useSearch } from 'wouter'
import { addDays, mondayOf, today } from '../../shared/dates'
import { dayLong, dayTitle, slotName, weekDays, weekLabel } from '../../shared/planning'
import { SLOTS, type Week } from '../../shared/types'
import { api } from '../api'
import { MealSheet, MealText, type Cell } from '../components/MealSheet'
import { useStore } from '../store'
import { Button, Dialog, Icon, TAB_BAR_SPACE, TabBar, useGo } from '../ui'

const ISO = /^\d{4}-\d{2}-\d{2}$/

export function Planning() {
  const go = useGo()
  const todayIso = today()
  // Semaine affichée dans l'URL (?semaine=lundi), pour la retrouver au retour du détail d'une idée.
  const param = new URLSearchParams(useSearch()).get('semaine')
  const monday = mondayOf(param && ISO.test(param) ? param : todayIso)
  const isCurrent = monday === mondayOf(todayIso)
  const showWeek = (m: string) =>
    go(m === mondayOf(todayIso) ? '/planning' : `/planning?semaine=${m}`, {
      replace: true,
    })

  const [week, setWeek] = useState<{ monday: string; data: Week } | null>(null)
  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)
  const { fail, refreshKey } = useStore()
  useEffect(() => {
    let live = true
    api<Week>('GET', `/meals?from=${monday}&to=${addDays(monday, 6)}`)
      .then((data) => live && setWeek({ monday, data }))
      .catch((e: unknown) => live && fail(e))
    return () => {
      live = false
    }
  }, [monday, version, fail, refreshKey])
  const data = week?.monday === monday ? week.data : null

  // À l'ouverture sur la semaine en cours : le jour même visible.
  const scrolled = useRef(false)
  useEffect(() => {
    if (!data || scrolled.current) return
    scrolled.current = true
    if (isCurrent) document.getElementById(`jour-${todayIso}`)?.scrollIntoView({ block: 'nearest' })
  }, [data, isCurrent, todayIso])

  // Balayage horizontal : semaine précédente / suivante (geste franchement horizontal uniquement).
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onTouchEnd = (e: TouchEvent) => {
    const t = touch.current
    const end = e.changedTouches[0]
    touch.current = null
    if (!t || !end) return
    const dx = end.clientX - t.x
    const dy = end.clientY - t.y
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) showWeek(addDays(monday, dx < 0 ? 7 : -7))
  }

  const [cell, setCell] = useState<Cell | null>(null)
  const [naming, setNaming] = useState<string | null>(null)

  return (
    <div className={`mx-auto min-h-dvh max-w-[480px] ${TAB_BAR_SPACE}`}>
      <div className="flex flex-col gap-3 px-5 pt-7">
        <div className="flex items-center justify-between">
          <h1 className="font-titre text-[28px] font-bold">Planning</h1>
          <button
            onClick={() =>
              isCurrent ? document.getElementById(`jour-${todayIso}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) : showWeek(mondayOf(todayIso))
            }
            className="h-11 rounded-[22px] border border-bordure bg-carte px-4 text-sm font-semibold"
          >
            Aujourd’hui
          </button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <button
            aria-label="Semaine précédente"
            onClick={() => showWeek(addDays(monday, -7))}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-pastille"
          >
            <Icon.left />
          </button>
          <h2 className="min-w-0 text-center leading-tight font-semibold text-balance" aria-live="polite">
            {weekLabel(monday, todayIso)}
          </h2>
          <button
            aria-label="Semaine suivante"
            onClick={() => showWeek(addDays(monday, 7))}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-pastille"
          >
            <Icon.right />
          </button>
        </div>
      </div>

      <div
        className="flex flex-col gap-2.5 px-5 pt-3 pb-6"
        aria-busy={!data}
        onTouchStart={(e) => {
          const t = e.touches[0]
          touch.current = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY } : null
        }}
        onTouchEnd={onTouchEnd}
      >
        {weekDays(monday).map((date) => {
          const isToday = date === todayIso
          const label = data?.days.find((d) => d.date === date)?.label
          return (
            <section
              key={date}
              id={`jour-${date}`}
              className={`scroll-mt-4 overflow-hidden rounded-[18px] bg-carte ${isToday ? 'border-2 border-accent' : label ? 'border border-accent' : 'border border-bordure'}`}
            >
              <button
                onClick={() => setNaming(date)}
                aria-label={`${dayLong(date, todayIso)}${label ? `, ${label}` : ''} : nommer le jour`}
                // Jour nommé : en-tête moutarde plein, pour repérer d'un coup d'œil les jours spéciaux.
                className={`flex min-h-11 w-full items-center gap-2 px-3.5 py-2.5 text-left ${label ? 'bg-accent' : isToday ? 'bg-filtre' : 'bg-pastille'}`}
              >
                <span className="text-sm font-bold">{dayTitle(date)}</span>
                {isToday && <span className={`rounded-[10px] px-2 py-0.5 text-[11px] font-bold ${label ? 'bg-carte' : 'bg-accent'}`}>Aujourd’hui</span>}
                <span className={`min-w-0 flex-1 truncate text-right text-[13px] font-semibold ${label ? 'text-texte' : 'text-filtre-texte'}`}>{label}</span>
              </button>
              {SLOTS.map((slot) => {
                const meal = data?.meals.find((m) => m.date === date && m.slot === slot) ?? null
                return (
                  <button
                    key={slot}
                    disabled={!data}
                    onClick={() => setCell({ date, slot, meal })}
                    aria-label={meal ? undefined : `${dayTitle(date)}, ${slotName(slot)} : ajouter un repas`}
                    className="flex min-h-11 w-full items-center gap-2.5 border-t border-[#F3EBCB] px-3.5 py-1.5 text-left"
                  >
                    <span className="w-[38px] shrink-0 text-xs font-semibold text-texte-2">{slotName(slot)}</span>
                    {meal ? (
                      <MealText meal={meal} />
                    ) : (
                      <span
                        className={`flex h-8 flex-1 items-center rounded-[10px] border border-dashed border-[#C9BC8C] px-2.5 text-[13px] text-texte-2 ${data ? '' : 'invisible'}`}
                      >
                        + Ajouter
                      </span>
                    )}
                  </button>
                )
              })}
            </section>
          )
        })}
      </div>

      <TabBar current="planning" />

      {cell && <MealSheet key={`${cell.date}:${cell.slot}`} cell={cell} onClose={() => setCell(null)} onChanged={reload} />}
      <DayDialog date={naming} label={data?.days.find((d) => d.date === naming)?.label ?? ''} onClose={() => setNaming(null)} onChanged={reload} />
    </div>
  )
}

/** Nommer un jour (maquette 13). */
function DayDialog({ date, label, onClose, onChanged }: { date: string | null; label: string; onClose: () => void; onChanged: () => void }) {
  const { fail } = useStore()
  const [text, setText] = useState(label)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (date) setText(label)
  }, [date, label])

  async function save(value: string) {
    if (!date) return
    setBusy(true)
    try {
      await api('PUT', `/days/${date}`, { label: value })
      onClose()
      onChanged()
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={!!date} onClose={onClose} title={date ? dayLong(date, today()) : ''}>
      <form
        className="flex flex-col gap-3.5"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          void save(text)
        }}
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="day-label" className="text-[13px] font-semibold">
            Nom du jour
          </label>
          <input
            id="day-label"
            autoFocus
            value={text}
            maxLength={80}
            onChange={(e) => setText(e.target.value)}
            placeholder="Anniversaire de Léa…"
            className="h-12 w-full rounded-[14px] border-2 border-accent bg-carte px-[13px] text-base outline-none placeholder:text-texte-2"
          />
          <p className="text-xs text-texte-2">Affiché en haut du jour dans le planning.</p>
        </div>
        <div className="mt-1 flex gap-2.5">
          <Button type="button" variant="secondary" size="md" className="flex-1" disabled={busy || (!label && !text)} onClick={() => save('')}>
            Effacer
          </Button>
          <Button type="submit" size="md" className="flex-1" disabled={busy}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
