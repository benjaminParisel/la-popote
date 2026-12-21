import { useMemo, useState } from 'react'
import { today } from '../../shared/dates'
import { filterIdeas, NO_FILTERS, type Filters } from '../../shared/filter'
import { dayTitle, mealTitle, slotName, whenLabel } from '../../shared/planning'
import type { Idea, Meal, MealInput, Slot } from '../../shared/types'
import { api, ApiError } from '../api'
import { useStore } from '../store'
import { Button, Icon, inputClass, Label, Sheet, useLeaveSheet } from '../ui'
import { ActiveFilters, FilterSheet } from './FilterSheet'
import { Occupied, Segmented, SlotPicker, useSlotMeal } from './SlotPicker'

export interface Cell {
  date: string
  slot: Slot
  meal: Meal | null
}

type Mode = 'actions' | 'fill' | 'move'
const SHORTCUTS = ['Restes', 'Resto', 'Livraison', 'Pique-nique']

/**
 * Panneau d'une case du planning. Un seul panneau (une seule entrée d'historique) qui change de contenu :
 * actions sur une case remplie → remplir / modifier → déplacer. À monter avec une `key` par case.
 */
export function MealSheet({ cell, onClose, onChanged }: { cell: Cell; onClose: () => void; onChanged: () => void }) {
  const s = useStore()
  const leave = useLeaveSheet()
  const meal = cell.meal
  const { date, slot } = cell
  const initialIdea = meal?.ideaId != null && !meal.ideaDeleted ? meal.ideaId : null
  const [mode, setMode] = useState<Mode>(meal ? 'actions' : 'fill')
  const [busy, setBusy] = useState(false)

  // Remplissage (prérempli pour « Modifier »)
  // Idée passée à la corbeille : on propose son nom en texte libre, pour ne pas le perdre en modifiant.
  const deletedName = meal?.ideaDeleted ? meal.ideaName : null
  const [tab, setTab] = useState<'idee' | 'texte'>(meal?.freeText || deletedName ? 'texte' : 'idee')
  const [ideaId, setIdeaId] = useState(initialIdea)
  const [freeText, setFreeText] = useState(meal?.freeText ?? deletedName ?? '')
  const [label, setLabel] = useState(meal?.label ?? '')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)

  // Déplacement
  const [to, setTo] = useState<{ date: string; slot: Slot }>({ date, slot })
  const occupied = useSlotMeal(to.date, to.slot, mode === 'move')

  const list = useMemo(() => {
    const l = filterIdeas(s.ideas, query, filters, s.categoryOf)
    // L'idée déjà choisie (modification) en tête de liste.
    const p = l.findIndex((i) => i.id === initialIdea)
    return p > 0 ? [l[p]!, ...l.slice(0, p), ...l.slice(p + 1)] : l
  }, [s.ideas, query, filters, s.categoryOf, initialIdea])

  // Sous-titre d'une idée : ses critères, dans l'ordre du catalogue.
  const critOrder = useMemo(() => s.catalog.categories.flatMap((c) => c.criteria), [s.catalog])
  const subtitle = (i: Idea) =>
    critOrder
      .filter((c) => i.criteria.includes(c.id))
      .map((c) => c.name)
      .join(' · ')

  const title = `${dayTitle(date)} · ${slotName(slot)}`

  async function run(action: () => Promise<string | void>) {
    setBusy(true)
    try {
      const msg = await action()
      onClose()
      onChanged()
      if (msg) s.showToast(msg)
    } catch (e) {
      // Case modifiée par quelqu'un d'autre entre-temps : on recharge la semaine au lieu d'écraser.
      if (e instanceof ApiError && e.status === 409 && 'current' in e.data) {
        onClose()
        onChanged()
      }
      s.fail(e)
    } finally {
      setBusy(false)
    }
  }

  const expectedUpdatedAt = meal?.updatedAt ?? null
  const input: MealInput =
    tab === 'idee'
      ? { ideaId, freeText: null, label: label.trim() || null, expectedUpdatedAt }
      : {
          ideaId: null,
          freeText: freeText.trim() || null,
          label: label.trim() || null,
          expectedUpdatedAt,
        }
  const canSave = !!(input.ideaId || input.freeText || input.label)
  const save = () =>
    run(async () => {
      await api('PUT', `/meals/${date}/${slot}`, input)
    })

  const clear = () =>
    run(async () => {
      await api('DELETE', `/meals/${date}/${slot}?expected=${meal!.updatedAt}`)
      const old = meal!
      s.showToast('Case vidée', {
        label: 'Annuler',
        run: () => {
          s.showToast('Case restaurée')
          // Idée passée à la corbeille entre-temps : on garde au moins son nom.
          const back = {
            ...(old.ideaDeleted ? { freeText: old.ideaName } : { ideaId: old.ideaId, freeText: old.freeText }),
            label: old.label,
            expectedUpdatedAt: null, // seulement si personne n'a rempli la case entre-temps
          }
          api('PUT', `/meals/${date}/${slot}`, back).then(onChanged, s.fail)
        },
      })
    })

  const sameCell = to.date === date && to.slot === slot
  const move = () =>
    run(async () => {
      try {
        const r = await api<{ swapped: boolean }>('POST', '/meals/move', {
          from: { date, slot },
          to,
          swap: !!occupied,
        })
        return r.swapped ? 'Repas échangés' : `Déplacé à ${whenLabel(to.date, to.slot, today())}`
      } catch (e) {
        // Case remplie entre-temps : on redemande plutôt que d'échanger sans prévenir.
        if (e instanceof ApiError && e.status === 409) throw new ApiError(409, 'Case occupée entre-temps, réessaie.')
        throw e
      }
    })

  let body, footer, height
  if (mode === 'actions' && meal) {
    const canSee = meal.ideaId !== null && !meal.ideaDeleted
    const row = 'flex h-14 w-full items-center justify-between border-b border-bordure px-4 text-left text-[15px] font-medium last:border-0'
    body = (
      <>
        <div className="flex flex-col gap-1">
          <h2 className="font-titre text-[22px] font-bold">{title}</h2>
          <MealText meal={meal} big />
        </div>
        <nav className="flex shrink-0 flex-col overflow-hidden rounded-[18px] border border-bordure bg-carte">
          {canSee && (
            <button className={row} onClick={() => leave(`/idee/${meal.ideaId}`)}>
              Voir l’idée
              <Icon.chevron />
            </button>
          )}
          <button className={row} onClick={() => setMode('fill')}>
            Modifier
            <Icon.chevron />
          </button>
          <button className={row} onClick={() => setMode('move')}>
            Déplacer
            <Icon.chevron />
          </button>
          <button className={`${row} text-danger`} disabled={busy} onClick={clear}>
            Vider la case
          </button>
        </nav>
      </>
    )
  } else if (mode === 'move' && meal) {
    body = (
      <>
        <div className="flex flex-col gap-0.5">
          <h2 className="font-titre text-[22px] font-bold">Déplacer</h2>
          <p className="text-[15px] break-words text-texte-2">
            {mealTitle(meal) || meal.label} · {title}
          </p>
        </div>
        <SlotPicker date={to.date} slot={to.slot} onChange={(d, sl) => setTo({ date: d, slot: sl })} />
        {occupied && !sameCell && <Occupied meal={occupied}>Les deux repas seront échangés.</Occupied>}
      </>
    )
    footer = (
      <Button className="w-full" disabled={busy || sameCell || occupied === undefined} onClick={move}>
        {occupied && !sameCell ? 'Échanger' : 'Déplacer'}
      </Button>
    )
  } else {
    height = tab === 'idee' ? '86dvh' : undefined
    body = (
      <>
        <h2 className="font-titre text-[22px] font-bold">{title}</h2>
        <Segmented
          label="Type de repas"
          value={tab}
          options={[
            ['idee', 'Idée'],
            ['texte', 'Texte libre'],
          ]}
          onChange={setTab}
        />
        {tab === 'idee' ? (
          <>
            <label className="flex h-12 shrink-0 items-center gap-2.5 rounded-3xl border border-bordure bg-carte px-4 text-texte-2 focus-within:border-accent">
              <Icon.search />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher une idée…"
                aria-label="Rechercher une idée"
                className="min-w-0 flex-1 bg-transparent text-base text-texte outline-none placeholder:text-texte-2"
              />
            </label>
            <ActiveFilters value={filters} onChange={setFilters} onOpen={() => setFiltersOpen(true)} />
            {/* La liste défile seule pour garder le libellé visible ; la carte épouse son contenu. */}
            <div className="min-h-[156px] flex-[0_1_auto] overflow-y-auto overscroll-contain">
              <ul role="listbox" aria-label="Idées" className="overflow-hidden rounded-[18px] border border-bordure bg-carte">
                {list.map((i) => {
                  const sel = i.id === ideaId
                  const sub = subtitle(i)
                  return (
                    <li key={i.id} role="option" aria-selected={sel} className="border-t border-[#F3EBCB] first:border-0">
                      <button
                        type="button"
                        onClick={() => setIdeaId(sel ? null : i.id)}
                        className={`flex min-h-[52px] w-full items-center gap-2.5 px-3.5 py-2 text-left ${sel ? 'bg-[#FFF6D6]' : ''}`}
                      >
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="text-[15px] font-semibold break-words">{i.name}</span>
                          {sub && <span className="text-xs text-texte-2">{sub}</span>}
                        </span>
                        {sel && (
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent">
                            <Icon.check />
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
                {list.length === 0 && <li className="px-4 py-6 text-center text-sm text-texte-2">Aucune idée ne correspond.</li>}
              </ul>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="meal-text">Repas</Label>
              <input
                id="meal-text"
                value={freeText}
                maxLength={120}
                onChange={(e) => setFreeText(e.target.value)}
                placeholder="Restes, chez mamie…"
                className={inputClass}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {SHORTCUTS.map((t) => (
                <button key={t} type="button" onClick={() => setFreeText(t)} className="hit rounded-2xl border border-bordure bg-carte px-3 py-2 text-sm">
                  {t}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="meal-label">Libellé du repas (facultatif)</Label>
          <input
            id="meal-label"
            value={label}
            maxLength={120}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Avec qui ? Quelle occasion ?"
            className={`${inputClass} text-[15px]`}
          />
        </div>
      </>
    )
    footer = (
      <Button className="w-full" disabled={busy || !canSave} onClick={save}>
        {meal ? 'Enregistrer' : 'Planifier'}
      </Button>
    )
  }

  return (
    <>
      <Sheet open onClose={onClose} footer={footer} height={height}>
        {body}
      </Sheet>
      <FilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        value={filters}
        onApply={setFilters}
        count={(f) => filterIdeas(s.ideas, query, f, s.categoryOf).length}
      />
    </>
  )
}

/** Contenu d'une case remplie : idée (barrée si à la corbeille) ou texte libre en italique, puis libellé et auteur. */
export function MealText({ meal, big }: { meal: Meal; big?: boolean }) {
  const name = mealTitle(meal)
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
      {name && (
        <span className={`${big ? 'text-base' : 'text-sm'} break-words ${meal.ideaName ? 'font-semibold' : 'font-medium italic'}`}>
          {meal.ideaDeleted ? (
            <>
              <s>{name}</s> <span className="font-normal text-texte-2">(supprimée)</span>
            </>
          ) : (
            name
          )}
        </span>
      )}
      <span className={`${big ? 'text-[13px]' : 'text-xs'} break-words text-texte-2`}>
        {meal.label && <span className={`text-filtre-texte ${name ? '' : 'text-sm font-medium'}`}>{meal.label} · </span>}
        par {meal.createdByName}
      </span>
    </span>
  )
}
