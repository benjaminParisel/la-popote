import { useEffect, useMemo, useState } from 'react'
import { filterIdeas } from '../../shared/filter'
import type { Idea } from '../../shared/types'
import { ActiveFilters, FilterSheet } from '../components/FilterSheet'
import { useStore } from '../store'
import { CritPill, Icon, Sheet, TAB_BAR_SPACE, TabBar, TagPill, plural, useGo, useLeaveSheet } from '../ui'

/** Origine sur une carte : site d'un lien (« 🔗 cookomix.com »), sinon le texte (« 📖 Livre, p. 42 »). */
const originLabel = (o: string) => {
  const url = o.match(/https?:\/\/\S+/)?.[0]
  if (url)
    try {
      return `🔗 ${new URL(url).hostname.replace(/^www\./, '')}`
    } catch {}
  return `📖 ${o}`
}

export function IdeaCard({ idea }: { idea: Idea }) {
  const { criterionById, tagById } = useStore()
  const go = useGo()
  const crits = idea.criteria.flatMap((id) => criterionById.get(id) ?? [])
  const tags = idea.tags.flatMap((id) => tagById.get(id) ?? [])
  return (
    <li>
      <a
        href={`/idee/${idea.id}`}
        onClick={(e) => {
          e.preventDefault()
          go(`/idee/${idea.id}`)
        }}
        className="flex flex-col gap-2 rounded-[18px] border border-bordure bg-carte px-4 py-3.5"
      >
        <span className="text-base font-semibold">{idea.name}</span>
        {crits.length + tags.length > 0 && (
          <span className="flex flex-wrap gap-1.5">
            {crits.map((c) => (
              <CritPill key={c.id} c={c} />
            ))}
            {tags.map((t) => (
              <TagPill key={t.id} t={t} />
            ))}
          </span>
        )}
        {idea.origin && <span className="truncate text-xs text-texte-2">{originLabel(idea.origin)}</span>}
      </a>
    </li>
  )
}

export function Home() {
  const s = useStore()
  const [text, setText] = useState(s.query)
  const [filtersOpen, setFiltersOpen] = useState(false)

  // Recherche pendant la frappe, avec un court délai.
  useEffect(() => {
    const t = setTimeout(() => s.setQuery(text), 200)
    return () => clearTimeout(t)
  }, [text, s.setQuery])

  const list = useMemo(() => filterIdeas(s.ideas, s.query, s.filters, s.categoryOf), [s.ideas, s.query, s.filters, s.categoryOf])

  return (
    <div className={`mx-auto min-h-dvh max-w-[480px] ${TAB_BAR_SPACE}`}>
      <div className="flex flex-col gap-3.5 px-5 pt-7">
        <div className="flex items-center justify-between">
          <h1 className="font-titre text-[28px] font-bold">La Popote</h1>
          <MainMenu />
        </div>
        <label className="flex h-12 items-center gap-2.5 rounded-3xl border border-bordure bg-carte px-4 text-texte-2 focus-within:border-accent">
          <Icon.search />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Rechercher une recette…"
            aria-label="Rechercher une recette"
            className="min-w-0 flex-1 bg-transparent text-base text-texte outline-none placeholder:text-texte-2"
          />
        </label>
        <ActiveFilters value={s.filters} onChange={s.setFilters} onOpen={() => setFiltersOpen(true)} />
        <div className="text-[13px] text-texte-2">{plural(list.length, 'idée')}</div>
      </div>

      <ul className="flex flex-col gap-2.5 px-5 pt-2.5 pb-32">
        {list.map((i) => (
          <IdeaCard key={i.id} idea={i} />
        ))}
        {list.length === 0 && (
          <li className="py-10 text-center text-texte-2">
            {s.ideas.length === 0 ? 'Aucune idée pour l’instant. Ajoute la première avec « + ».' : 'Aucune idée ne correspond.'}
          </li>
        )}
      </ul>

      <FloatingActions add />

      <TabBar current="idees" />

      <FilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        value={s.filters}
        onApply={s.setFilters}
        count={(f) => filterIdeas(s.ideas, s.query, f, s.categoryOf).length}
      />

    </div>
  )
}

/** Bouton ☰ et son menu (Critères et étiquettes, Corbeille, Réglages). */
export function MainMenu() {
  const [open, setOpen] = useState(false)
  const leave = useLeaveSheet()
  return (
    <>
      <button aria-label="Menu" onClick={() => setOpen(true)} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-pastille">
        <Icon.menu />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)}>
        <nav className="flex flex-col overflow-hidden rounded-[18px] border border-bordure bg-carte">
          {[
            ['/criteres', 'Critères et étiquettes'],
            ['/corbeille', 'Corbeille'],
            ['/reglages', 'Réglages'],
          ].map(([to, label]) => (
            <button key={to} onClick={() => leave(to!)} className="flex h-14 items-center justify-between border-b border-bordure px-4 text-left text-[15px] font-medium last:border-0">
              {label}
              <Icon.chevron />
            </button>
          ))}
        </nav>
      </Sheet>
    </>
  )
}

/** « Au hasard » et « + » flottants au-dessus de la barre d'onglets. */
export function FloatingActions({ add = false, draw = '/hasard' }: { add?: boolean; draw?: string }) {
  const go = useGo()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-[480px] items-center justify-between bg-gradient-to-b from-fond/0 to-fond to-45% px-5 pt-10 pb-4">
      <button
        onClick={() => go(draw)}
        className="pointer-events-auto flex h-[52px] items-center gap-2 rounded-[26px] border border-bordure bg-carte px-5 text-[15px] font-semibold"
      >
        <Icon.dice />
        Au hasard
      </button>
      {add && (
        <button
          aria-label="Ajouter une idée"
          onClick={() => go('/ajouter')}
          className="pointer-events-auto flex size-[60px] items-center justify-center rounded-full bg-accent shadow-[0_8px_20px_rgba(0,0,0,0.2)]"
        >
          <Icon.plus />
        </button>
      )}
    </div>
  )
}
