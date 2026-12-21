import { useEffect, useState } from 'react'
import type { Filters } from '../../shared/filter'
import { normalize } from '../../shared/normalize'
import { useStore } from '../store'
import { Button, Chip, Sheet, plural } from '../ui'

const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

/**
 * Panneau de filtres : critères groupés par catégorie, puis étiquettes.
 * Travaille sur un brouillon ; « Voir N idées » applique.
 */
export function FilterSheet({
  open, onClose, value, onApply, count,
}: { open: boolean; onClose: () => void; value: Filters; onApply: (f: Filters) => void; count: (f: Filters) => number }) {
  const { catalog } = useStore()
  const [draft, setDraft] = useState(value)
  useEffect(() => {
    if (open) setDraft(value)
  }, [open, value])
  const n = count(draft)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      height="82dvh"
      footer={
        <Button
          className="w-full"
          onClick={() => {
            onApply(draft)
            onClose()
          }}
        >
          Voir {plural(n, 'idée')}
        </Button>
      }
    >
      <div className="flex items-center justify-between">
        <h2 className="font-titre text-2xl font-bold">Filtres</h2>
        <button className="h-11 px-2 text-[15px] font-semibold text-filtre-texte underline" onClick={() => setDraft({ criteria: [], tags: [] })}>
          Effacer
        </button>
      </div>
      {catalog.categories.map(
        (cat) =>
          cat.criteria.length > 0 && (
            <section key={cat.id} className="flex flex-col gap-2">
              <h3 className="text-[13px] font-semibold">{cat.name}</h3>
              <div className="flex flex-wrap gap-2">
                {cat.criteria.map((c) => (
                  <Chip key={c.id} selected={draft.criteria.includes(c.id)} onClick={() => setDraft({ ...draft, criteria: toggle(draft.criteria, c.id) })}>
                    {c.name}
                  </Chip>
                ))}
              </div>
            </section>
          ),
      )}
      {catalog.tags.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-[13px] font-semibold">Étiquettes</h3>
          <div className="flex flex-wrap gap-2">
            {catalog.tags.map((t) => (
              <Chip key={t.id} dashed selected={draft.tags.includes(t.id)} onClick={() => setDraft({ ...draft, tags: toggle(draft.tags, t.id) })}>
                #{t.name}
              </Chip>
            ))}
          </div>
        </section>
      )}
    </Sheet>
  )
}

/** Filtres rapides (les plus consultés) : critères dont le nom commence par ces mots, sans casse ni accents. */
const QUICK = ['plat', 'rapide']

/** Bouton « Filtres » + filtres rapides + pastilles des filtres actifs (retirables) + « Effacer les filtres ». */
export function ActiveFilters({ value, onChange, onOpen }: { value: Filters; onChange: (f: Filters) => void; onOpen: () => void }) {
  const { criterionById, tagById } = useStore()
  const crits = value.criteria.flatMap((id) => criterionById.get(id) ?? [])
  // Raccourcis non actifs ; une fois activé, le filtre s'affiche comme les autres pastilles actives.
  const all = [...criterionById.values()]
  const quick = QUICK.flatMap((q) => all.find((c) => normalize(c.name).startsWith(q)) ?? []).filter((c) => !value.criteria.includes(c.id))
  const tags = value.tags.flatMap((id) => tagById.get(id) ?? [])
  const pill = 'hit flex h-9 items-center rounded-[18px] bg-filtre px-3 text-sm font-semibold text-filtre-texte'
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button onClick={onOpen} className="hit flex h-9 items-center gap-1.5 rounded-[18px] border border-bordure bg-carte px-3.5 text-sm font-semibold">
        Filtres
      </button>
      {quick.map((c) => (
        <button
          key={`q${c.id}`}
          className="hit flex h-9 items-center rounded-[18px] border border-bordure bg-carte px-3 text-sm font-medium"
          aria-label={`Filtrer : ${c.name}`}
          onClick={() => onChange({ ...value, criteria: [...value.criteria, c.id] })}
        >
          {c.name.replace(/\s*\(.*\)$/, '')}
        </button>
      ))}
      {crits.map((c) => (
        <button key={`c${c.id}`} className={pill} aria-label={`Retirer le filtre ${c.name}`} onClick={() => onChange({ ...value, criteria: value.criteria.filter((x) => x !== c.id) })}>
          {c.name} ×
        </button>
      ))}
      {tags.map((t) => (
        <button key={`t${t.id}`} className={`${pill} border border-dashed border-filtre-texte`} aria-label={`Retirer le filtre #${t.name}`} onClick={() => onChange({ ...value, tags: value.tags.filter((x) => x !== t.id) })}>
          #{t.name} ×
        </button>
      ))}
      {crits.length + tags.length > 0 && (
        <button className="hit h-9 px-1 text-sm font-semibold text-filtre-texte underline" onClick={() => onChange({ criteria: [], tags: [] })}>
          Effacer les filtres
        </button>
      )}
    </div>
  )
}
