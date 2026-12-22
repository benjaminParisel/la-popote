import {
  closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors,
  type DragEndEvent, type Modifier,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState, type CSSProperties } from 'react'
import type { Category, Criterion } from '../../shared/types'
import { api } from '../api'
import { CatalogDialog, type CatalogModal } from '../components/CatalogDialog'
import { useStore } from '../store'
import { Header, Icon, plural, Screen } from '../ui'

const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 })

/** Glisser-déposer par la poignée seulement (elle seule a `touch-action: none`) : le reste défile normalement. */
function useDndSensors() {
  return useSensors(
    useSensor(MouseSensor),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
}

/** Élément réordonnable : style de déplacement + poignée. */
function useRow(id: number, label: string) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    position: 'relative',
    zIndex: isDragging ? 10 : undefined,
  }
  const handle = (
    <button
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`Déplacer « ${label} »`}
      className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center text-texte-2"
    >
      <Icon.grip />
    </button>
  )
  return { ref: setNodeRef, style, handle, isDragging }
}

function CriterionRow({ crit, onEdit, draw }: { crit: Criterion; onEdit: () => void; draw: boolean }) {
  const row = useRow(crit.id, crit.name)
  const s = useStore()
  const [busy, setBusy] = useState(false)
  // Catégorie du tirage : 🎲 = proposé comme onglet dans « Au hasard ».
  const toggleDraw = async () => {
    setBusy(true)
    try {
      await api('PATCH', `/criteria/${crit.id}`, { inDraw: !crit.inDraw })
      await s.reloadCatalog()
    } catch (e) {
      s.fail(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div
      ref={row.ref}
      style={row.style}
      className={`flex h-11 items-center border-t border-[#F3EBCB] bg-carte pl-0.5 ${draw ? 'pr-1' : 'pr-4'} ${row.isDragging ? 'shadow-lg' : ''}`}
    >
      {row.handle}
      <button onClick={onEdit} className="-ml-1 flex h-full min-w-0 flex-1 items-center gap-2 text-left">
        <span className="min-w-0 flex-1 truncate text-[15px]">{crit.name}</span>
        <span className="shrink-0 text-[13px] text-texte-2">{plural(crit.count, 'idée')}</span>
      </button>
      {draw && (
        <button
          type="button"
          onClick={toggleDraw}
          disabled={busy}
          aria-pressed={crit.inDraw}
          aria-label={`Proposer « ${crit.name} » dans Au hasard`}
          title={crit.inDraw ? 'Proposé dans « Au hasard »' : 'Pas proposé dans « Au hasard »'}
          className={`ml-1 flex size-11 shrink-0 items-center justify-center text-xl ${crit.inDraw ? '' : 'opacity-25 grayscale'}`}
        >
          🎲
        </button>
      )}
    </div>
  )
}

function CategoryCard({
  cat, onOpen, onReorder,
}: { cat: Category; onOpen: (m: CatalogModal) => void; onReorder: (criteria: Criterion[]) => void }) {
  const row = useRow(cat.id, cat.name)
  const sensors = useDndSensors()
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const ids = cat.criteria.map((c) => c.id)
    onReorder(arrayMove(cat.criteria, ids.indexOf(Number(active.id)), ids.indexOf(Number(over.id))))
  }
  return (
    <section
      ref={row.ref}
      style={row.style}
      aria-label={cat.name}
      className={`overflow-hidden rounded-[18px] border border-bordure bg-carte ${row.isDragging ? 'shadow-xl' : ''}`}
    >
      <div className="flex min-h-11 items-center bg-pastille pr-1 pl-0.5">
        {row.handle}
        <h2 className="-ml-1 min-w-0 truncate text-[15px] font-bold">{cat.emoji && `${cat.emoji} `}{cat.name}</h2>
        
        <button onClick={() => onOpen({ kind: 'cat', cat })} className="ml-auto h-11 shrink-0 px-3 text-[13px] text-texte-2">
          Modifier
        </button>
      </div>
      {cat.isDraw && (
        <p className="border-b border-bordure bg-pastille px-4 pb-2.5 text-[13px] text-filtre-texte">🎲 Utilisée par « Au hasard ». Touche 🎲 à droite d’un critère pour le proposer ou non dans le tirage.</p>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[verticalOnly]} onDragEnd={onDragEnd}>
        <SortableContext items={cat.criteria.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          {cat.criteria.map((crit) => (
            <CriterionRow key={crit.id} crit={crit} draw={cat.isDraw} onEdit={() => onOpen({ kind: 'crit', crit })} />
          ))}
        </SortableContext>
      </DndContext>
      <button
        onClick={() => onOpen({ kind: 'newCrit', cat })}
        className="flex h-11 w-full items-center border-t border-[#F3EBCB] px-4 text-sm font-semibold text-filtre-texte"
      >
        + Ajouter un critère
      </button>
    </section>
  )
}

export function Catalog() {
  const s = useStore()
  const [modal, setModal] = useState<CatalogModal | null>(null)
  // Ordre affiché pendant l'enregistrement (mise à jour optimiste).
  const [pending, setPending] = useState<Category[] | null>(null)
  const cats = pending ?? s.catalog.categories
  const sensors = useDndSensors()

  const saveOrder = async (next: Category[], path: string, ids: number[]) => {
    setPending(next)
    try {
      await api('PUT', path, { ids })
      await s.reloadCatalog()
    } catch (e) {
      s.fail(e)
    } finally {
      setPending(null)
    }
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const ids = cats.map((c) => c.id)
    const next = arrayMove(cats, ids.indexOf(Number(active.id)), ids.indexOf(Number(over.id)))
    void saveOrder(next, '/categories/order', next.map((c) => c.id))
  }

  return (
    <Screen header={<Header title="Critères et étiquettes" />}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[verticalOnly]} onDragEnd={onDragEnd}>
        <SortableContext items={cats.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          {cats.map((cat) => (
            <CategoryCard
              key={cat.id}
              cat={cat}
              onOpen={setModal}
              onReorder={(criteria) =>
                void saveOrder(
                  cats.map((c) => (c.id === cat.id ? { ...c, criteria } : c)),
                  '/criteria/order',
                  criteria.map((c) => c.id),
                )
              }
            />
          ))}
        </SortableContext>
      </DndContext>

      <button
        onClick={() => setModal({ kind: 'newCat' })}
        className="h-11 shrink-0 rounded-full border border-dashed border-texte-2 text-sm font-semibold"
      >
        + Nouvelle catégorie
      </button>

      <section className="flex flex-col gap-2">
        <h2 className="text-[15px] font-bold">Étiquettes</h2>
        {s.catalog.tags.length ? (
          <div className="flex flex-wrap gap-2">
            {s.catalog.tags.map((tag) => (
              <button
                key={tag.id}
                onClick={() => setModal({ kind: 'tag', tag })}
                className="hit rounded-2xl border border-dashed border-texte-2 px-3 py-2 text-sm"
              >
                #{tag.name} <span className="text-texte-2">· {tag.count}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-texte-2">Aucune étiquette pour l’instant. Elles se créent depuis le formulaire d’une idée.</p>
        )}
      </section>

      {modal && <CatalogDialog modal={modal} onClose={() => setModal(null)} />}
    </Screen>
  )
}
