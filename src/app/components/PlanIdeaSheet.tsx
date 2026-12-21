import { useEffect, useState } from 'react'
import { addDays, nextEmptySlot, today } from '../../shared/dates'
import { mealKey, mealTitle, whenLabel } from '../../shared/planning'
import type { Idea, Slot, Week } from '../../shared/types'
import { api, ApiError } from '../api'
import { useStore } from '../store'
import { Button, Sheet } from '../ui'
import { Occupied, SlotPicker, useSlotMeal } from './SlotPicker'

/**
 * « Planifier » une idée (depuis le détail ou « Au hasard ») : choix du jour et du moment,
 * par défaut la prochaine case vide à partir d'aujourd'hui (nextEmptySlot).
 */
export function PlanIdeaSheet({ idea, open, onClose }: { idea: Pick<Idea, 'id' | 'name'>; open: boolean; onClose: () => void }) {
  const { showToast, fail } = useStore()
  const [target, setTarget] = useState<{ date: string; slot: Slot } | null>(null)
  const [busy, setBusy] = useState(false)
  const occupied = useSlotMeal(target?.date ?? '', target?.slot ?? 'midi', open && !!target)
  const replacing = !!occupied && !!mealTitle(occupied)

  // À l'ouverture : prochaine case vide sur les ~60 jours à venir.
  useEffect(() => {
    if (!open) return
    setTarget(null)
    let live = true
    const from = today()
    api<Week>('GET', `/meals?from=${from}&to=${addDays(from, 60)}`)
      .then((w) => new Set(w.meals.map((m) => mealKey(m.date, m.slot))))
      .catch(() => new Set<string>())
      .then((taken) => live && setTarget(nextEmptySlot(taken)))
    return () => {
      live = false
    }
  }, [open])

  async function save() {
    if (!target) return
    setBusy(true)
    try {
      await api('PUT', `/meals/${target.date}/${target.slot}`, {
        ideaId: idea.id,
        label: occupied?.label ?? null, // le libellé de la case (« Avec Paul et Marie ») est conservé
        expectedUpdatedAt: occupied?.updatedAt ?? null, // pas d'écrasement si la case a changé entre-temps
      })
      onClose()
      showToast(`Prévue ${whenLabel(target.date, target.slot, today())}`)
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) onClose() // case remplie entre-temps : on referme
      fail(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      footer={
        <Button className="w-full" disabled={!target || occupied === undefined || busy} onClick={save}>
          {replacing ? 'Remplacer' : 'Planifier'}
        </Button>
      }
    >
      <div className="flex flex-col gap-0.5">
        <h2 className="font-titre text-[22px] font-bold">Planifier</h2>
        <p className="text-[15px] break-words text-texte-2">{idea.name}</p>
      </div>
      {target ? (
        <>
          <SlotPicker date={target.date} slot={target.slot} onChange={(date, slot) => setTarget({ date, slot })} />
          {replacing && occupied && <Occupied meal={occupied}>Il sera remplacé.</Occupied>}
        </>
      ) : (
        <div className="h-[150px]" aria-busy="true" />
      )}
    </Sheet>
  )
}
