import { useMemo } from 'react'
import { useSearchParams } from 'wouter'
import { filterIdeas, type Filters } from '../../shared/filter'
import { normalize } from '../../shared/normalize'
import { useStore } from '../store'
import { DrawButton, Icon, MainMenu, TAB_BAR_SPACE, TabBar, plural, useBack, useGo } from '../ui'
import { IdeaCard, SortSelect, sortIdeas } from './Home'

const ids = (v: string | null) => (v ? v.split(',').map(Number).filter(Number.isInteger) : [])

/** Filtres de l'accueil lus dans l'URL (`c` critères, `t` étiquettes), sans ceux supprimés entre-temps. */
export const accueilFilters = (params: URLSearchParams, s: { categoryOf: ReadonlyMap<number, number>; tagById: ReadonlyMap<number, unknown> }): Filters => ({
  criteria: ids(params.get('c')).filter((id) => s.categoryOf.has(id)),
  tags: ids(params.get('t')).filter((id) => s.tagById.has(id)),
})

/** URL de l'accueil : l'état vit dans l'adresse, le bouton retour remonte donc d'un niveau. */
const url = (f: Filters, vue?: string) => {
  const p = new URLSearchParams()
  if (f.criteria.length) p.set('c', f.criteria.join(','))
  if (f.tags.length) p.set('t', f.tags.join(','))
  if (vue) p.set('vue', vue)
  const q = p.toString().replaceAll('%2C', ',')
  return q ? `/?${q}` : '/'
}

function Card({ title, count, emoji, onClick }: { title: string; count: number; emoji?: string; onClick: () => void }) {
  return (
    <li>
      <button
        onClick={onClick}
        disabled={count === 0}
        className="flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-[18px] border border-bordure bg-carte p-4 text-center disabled:opacity-45"
      >
        {emoji && <span className="text-[40px] leading-none" aria-hidden="true">{emoji}</span>}
        <span className="font-titre text-lg leading-tight font-bold">{title}</span>
        <span className="text-[13px] text-texte-2">{plural(count, 'recette')}</span>
      </button>
    </li>
  )
}

/**
 * Accueil « cartes » : catégorie → critère → recettes, avec « Affiner » pour cumuler les filtres.
 * Filtres propres à l'accueil (dans l'URL), indépendants de ceux de l'onglet Idées.
 */
export function Accueil() {
  const s = useStore()
  const go = useGo()
  const back = useBack()
  const [params] = useSearchParams()
  const f = accueilFilters(params, s)
  const empty = f.criteria.length + f.tags.length === 0
  const vue = params.get('vue') ?? (empty ? 'cats' : null)

  const count = (g: Filters) => filterIdeas(s.ideas, '', g, s.categoryOf).length
  const results = useMemo(() => sortIdeas(filterIdeas(s.ideas, '', f, s.categoryOf), s.sort), [s.ideas, s.categoryOf, params, s.sort])
  const category = s.catalog.categories.find((c) => String(c.id) === vue)

  const crits = f.criteria.flatMap((id) => s.criterionById.get(id) ?? [])
  const tags = f.tags.flatMap((id) => s.tagById.get(id) ?? [])
  // Raccourci de l'accueil vers l'étiquette « à tester » (si elle existe).
  const aTester = s.catalog.tags.find((t) => normalize(t.name) === 'a tester')
  const pill = 'hit flex h-9 items-center rounded-[18px] bg-filtre px-3 text-sm font-semibold text-filtre-texte'

  let title = 'La Popote'
  let body
  if (vue === 'cats') {
    title = empty ? 'La Popote' : 'Affiner'
    body = (
      <ul className="grid grid-cols-2 gap-2.5">
        {s.catalog.categories.map(
          (cat) =>
            cat.criteria.length > 0 && (
              <Card key={cat.id} title={cat.name} emoji={cat.emoji ?? undefined} count={results.filter((i) => i.criteria.some((c) => s.categoryOf.get(c) === cat.id)).length} onClick={() => go(url(f, String(cat.id)))} />
            ),
        )}
        {s.catalog.tags.length > 0 && <Card title="Étiquettes" emoji="🏷️" count={results.filter((i) => i.tags.length > 0).length} onClick={() => go(url(f, 'tags'))} />}
        {empty && aTester && <Card title={`#${aTester.name}`} emoji="🧪" count={aTester.count} onClick={() => go(url({ criteria: [], tags: [aTester.id] }))} />}
        {empty && (
          <li className="col-span-2">
            <button
              onClick={() => go('/hasard?c=&t=')}
              className="flex min-h-24 w-full items-center justify-center gap-3 rounded-[18px] bg-accent p-4 shadow-[0_8px_20px_rgba(0,0,0,0.12)]"
            >
              <span className="text-[40px] leading-none" aria-hidden="true">🎲</span>
              <span className="font-titre text-xl font-bold">Tirer une idée au hasard</span>
            </button>
          </li>
        )}
      </ul>
    )
  } else if (vue === 'tags') {
    title = 'Étiquettes'
    body = (
      <ul className="grid grid-cols-2 gap-2.5">
        {s.catalog.tags
          .filter((t) => !f.tags.includes(t.id))
          .map((t) => (
            <Card key={t.id} title={`#${t.name}`} count={count({ ...f, tags: [...f.tags, t.id] })} onClick={() => go(url({ ...f, tags: [...f.tags, t.id] }))} />
          ))}
      </ul>
    )
  } else if (category) {
    title = category.name
    body = (
      <ul className="grid grid-cols-2 gap-2.5">
        {category.criteria
          .filter((c) => !f.criteria.includes(c.id))
          .map((c) => (
            <Card key={c.id} title={c.name} count={count({ ...f, criteria: [...f.criteria, c.id] })} onClick={() => go(url({ ...f, criteria: [...f.criteria, c.id] }))} />
          ))}
      </ul>
    )
  } else {
    title = 'Recettes'
    body = (
      <>
        <div className="flex items-center justify-between text-[13px] text-texte-2">
          {plural(results.length, 'idée')}
          <SortSelect />
        </div>
        <ul className="flex flex-col gap-2.5">
          {results.map((i) => (
            <IdeaCard key={i.id} idea={i} />
          ))}
          {results.length === 0 && <li className="py-10 text-center text-texte-2">Aucune idée ne correspond.</li>}
        </ul>
      </>
    )
  }

  return (
    <div className={`mx-auto min-h-dvh max-w-[480px] ${TAB_BAR_SPACE}`}>
      <div className="flex flex-col gap-3.5 px-5 pt-7 pb-8">
        <div className="flex items-center gap-2">
          {!(vue === 'cats' && empty) && (
            <button aria-label="Retour" onClick={back} className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full">
              <Icon.back />
            </button>
          )}
          <h1 className="font-titre min-w-0 flex-1 truncate text-[28px] font-bold">{title}</h1>
          {/* Le tirage reprend les filtres de l'accueil (paramètre `c` présent, même vide).
              Masqué sur le premier écran, qui a son gros bouton « Tirer une idée au hasard ». */}
          {!(vue === 'cats' && empty) && <DrawButton to={`/hasard?c=${f.criteria.join(',')}&t=${f.tags.join(',')}`} />}
          <MainMenu />
        </div>
        {vue === 'cats' && empty && <p className="-mt-2 text-texte-2">Qu’est-ce qu’on mange ?</p>}
        {!empty && (
          <div className="flex flex-wrap items-center gap-2">
            {crits.map((c) => (
              <button key={`c${c.id}`} className={pill} aria-label={`Retirer le filtre ${c.name}`} onClick={() => go(url({ ...f, criteria: f.criteria.filter((x) => x !== c.id) }, vue ?? undefined), { replace: true })}>
                {c.name} ×
              </button>
            ))}
            {tags.map((t) => (
              <button key={`t${t.id}`} className={`${pill} border border-dashed border-filtre-texte`} aria-label={`Retirer le filtre #${t.name}`} onClick={() => go(url({ ...f, tags: f.tags.filter((x) => x !== t.id) }, vue ?? undefined), { replace: true })}>
                #{t.name} ×
              </button>
            ))}
            {vue === null && (
              <button onClick={() => go(url(f, 'cats'))} className="hit flex h-9 items-center rounded-[18px] border border-bordure bg-carte px-3.5 text-sm font-semibold">
                + Affiner
              </button>
            )}
          </div>
        )}
        {body}
      </div>
      <TabBar current="accueil" />
    </div>
  )
}
