import { useEffect, useState } from 'react'
import { TRASH_DAYS, type TrashedIdea } from '../../shared/types'
import { api } from '../api'
import { useStore } from '../store'
import { Header, Screen } from '../ui'

/** Jours calendaires écoulés depuis `ms` (0 = aujourd'hui). */
const daysSince = (ms: number) => {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  return Math.round((day(new Date()) - day(new Date(ms))) / 86_400_000)
}

const ago = (n: number) => (n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : `il y a ${n} jours`)
/** La purge quotidienne efface les idées supprimées depuis plus de 30 jours. */
const erasedIn = (n: number) => (n <= 0 ? 'Effacée aujourd’hui' : n === 1 ? 'Effacée demain' : `Effacée dans ${n} jours`)

export function Trash() {
  const s = useStore()
  const [items, setItems] = useState<TrashedIdea[] | null>(null)
  const [busy, setBusy] = useState<number | null>(null)

  useEffect(() => {
    api<TrashedIdea[]>('GET', '/trash').then(setItems).catch(s.fail)
  }, [s.fail])

  const restore = async (idea: TrashedIdea) => {
    setBusy(idea.id)
    try {
      await api('POST', `/ideas/${idea.id}/restore`)
      setItems((list) => list?.filter((i) => i.id !== idea.id) ?? null)
      await Promise.all([s.reloadIdeas(), s.reloadCatalog()])
      s.showToast(`« ${idea.name} » restaurée`)
    } catch (e) {
      s.fail(e)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Screen header={<Header title="Corbeille" />}>
      <p className="rounded-[14px] bg-pastille px-3.5 py-2.5 text-[13px] leading-[1.4]">
        Les idées supprimées sont effacées définitivement au bout de {TRASH_DAYS} jours.
      </p>
      {items === null ? (
        <div aria-busy="true" />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-1 px-6 pt-12 text-center">
          <p className="font-titre text-xl font-bold">La corbeille est vide</p>
          <p className="text-sm text-texte-2">Les idées supprimées apparaîtront ici pendant {TRASH_DAYS} jours.</p>
        </div>
      ) : (
        items.map((idea) => {
          const n = daysSince(idea.deletedAt)
          return (
            <div key={idea.id} className="flex items-center gap-3 rounded-[18px] border border-bordure bg-carte px-4 py-3.5">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-base font-semibold break-words">{idea.name}</p>
                <p className="text-xs text-texte-2">
                  Supprimée par {idea.deletedByName}, {ago(n)}
                </p>
                <p className="text-xs text-texte-2">{erasedIn(TRASH_DAYS - n)}</p>
              </div>
              <button
                onClick={() => restore(idea)}
                disabled={busy !== null}
                className="h-11 shrink-0 rounded-full bg-filtre px-3.5 text-sm font-semibold text-filtre-texte disabled:opacity-50"
              >
                Restaurer
              </button>
            </div>
          )
        })
      )}
    </Screen>
  )
}
