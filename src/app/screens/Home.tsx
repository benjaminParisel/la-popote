import { useEffect, useMemo, useState } from 'react'
import { filterIdeas } from '../../shared/filter'
import type { Idea } from '../../shared/types'
import { ActiveFilters, FilterSheet } from '../components/FilterSheet'
import { useStore } from '../store'
import { CritPill, DrawButton, Icon, MainMenu, TAB_BAR_SPACE, TabBar, TagPill, plural, useGo } from '../ui'

/** Origine sur une carte : site d'un lien (« 🔗 cookomix.com »), sinon le texte (« 📖 Livre, p. 42 »). */
export const originLabel = (o: string) => {
  const url = o.match(/https?:\/\/\S+/)?.[0]
  if (url)
    try {
      return `🔗 ${new URL(url).hostname.replace(/^www\./, '')}`
    } catch {}
  return `📖 ${o}`
}

/** Tri commun aux listes (Idées, recettes de l'accueil). L'API renvoie les derniers ajouts en tête. */
export const sortIdeas = <T extends Idea>(l: T[], sort: 'recent' | 'alpha'): T[] =>
  sort === 'alpha' ? [...l].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base', numeric: true })) : l

/** Choix du tri, partagé entre l'onglet Idées et l'accueil. */
export function SortSelect() {
  const s = useStore()
  return (
    <label className="-my-3 flex h-11 items-center gap-1">
      Tri :
      <select value={s.sort} onChange={(e) => s.setSort(e.target.value as 'recent' | 'alpha')} className="h-11 bg-transparent font-semibold text-texte outline-none">
        <option value="recent">Derniers ajouts</option>
        <option value="alpha">Alphabétique</option>
      </select>
    </label>
  )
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
  const go = useGo()
  const [text, setText] = useState(s.query)
  const [filtersOpen, setFiltersOpen] = useState(false)

  // Recherche pendant la frappe, avec un court délai.
  useEffect(() => {
    const t = setTimeout(() => s.setQuery(text), 200)
    return () => clearTimeout(t)
  }, [text, s.setQuery])

  const list = useMemo(() => {
    return sortIdeas(filterIdeas(s.ideas, s.query, s.filters, s.categoryOf), s.sort)
  }, [s.ideas, s.query, s.filters, s.categoryOf, s.sort])

  return (
    <div className={`mx-auto min-h-dvh max-w-[480px] ${TAB_BAR_SPACE}`}>
      <div className="flex flex-col gap-3.5 px-5 pt-7">
        <div className="flex items-center gap-2">
          <h1 className="font-titre min-w-0 flex-1 truncate text-[28px] font-bold">La Popote</h1>
          <DrawButton />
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
        <div className="flex items-center justify-between text-[13px] text-texte-2">
          {plural(list.length, 'idée')}
          <SortSelect />
        </div>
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

      <button
        aria-label="Ajouter une idée"
        onClick={() => go('/ajouter')}
        className="fixed right-[max(20px,calc(50%-220px))] bottom-[calc(92px+env(safe-area-inset-bottom))] z-20 flex size-[60px] items-center justify-center rounded-full bg-accent shadow-[0_8px_20px_rgba(0,0,0,0.2)]"
      >
        <Icon.plus />
      </button>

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
