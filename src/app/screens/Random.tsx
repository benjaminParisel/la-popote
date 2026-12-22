import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'wouter'
import { drawPool, pickRandom, preselectedType } from '../../shared/filter'
import { PlanIdeaSheet } from '../components/PlanIdeaSheet'
import { useStore } from '../store'
import { Button, CritPill, Header, Linkify, Screen, TagPill, useGo } from '../ui'
import { originLabel } from './Home'
import { accueilFilters } from './Accueil'

export function Random() {
  const s = useStore()
  const go = useGo()
  const drawId = s.drawCategory?.id ?? null
  // Venu de l'accueil (`?c=`) : ses filtres ; sinon ceux de la liste Idées.
  const [params] = useSearchParams()
  const fromAccueil = params.has('c')
  const filters = useMemo(() => (fromAccueil ? accueilFilters(params, s) : s.filters), [fromAccueil, params, s.filters, s.categoryOf, s.tagById])
  // Type choisi (critère de la catégorie du tirage). Pas de « Tous » : null seulement sans catégorie du tirage.
  // Onglets : critères de la catégorie du tirage cochés « proposé dans Au hasard ».
  const types = s.drawCategory?.criteria.filter((c) => c.inDraw) ?? []
  const [type, setType] = useState<number | null>(() => preselectedType(filters, s.categoryOf, s.drawCategory && { id: s.drawCategory.id, criteria: types }))
  const pool = useMemo(() => drawPool(s.ideas, filters, s.categoryOf, drawId, type), [s.ideas, filters, s.categoryOf, drawId, type])
  const [ideaId, setIdeaId] = useState<number | null>(() => pickRandom(pool, null)?.id ?? null)
  const [planning, setPlanning] = useState(false)
  const segments = useRef<HTMLDivElement>(null)

  // Type présélectionné hors de la zone visible (sélecteur défilant) : on l'y amène.
  useEffect(() => {
    segments.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [])

  const idea = pool.find((i) => i.id === ideaId)
  // Idée absente du tirage (données pas encore chargées, idée supprimée, type disparu) : on retire.
  useEffect(() => {
    if (!idea && pool.length) setIdeaId(pickRandom(pool, ideaId)?.id ?? null)
  }, [idea, pool, ideaId])

  const choose = (t: number | null) => {
    setType(t)
    setIdeaId(pickRandom(drawPool(s.ideas, filters, s.categoryOf, drawId, t), ideaId)?.id ?? null)
  }

  // Rappel des filtres de la liste hors catégorie du tirage (celle-ci est remplacée par le sélecteur).
  const applied = [
    ...filters.criteria.filter((c) => drawId === null || s.categoryOf.get(c) !== drawId).flatMap((c) => s.criterionById.get(c)?.name ?? []),
    ...filters.tags.flatMap((t) => (s.tagById.has(t) ? `#${s.tagById.get(t)!.name}` : [])),
  ]

  const crits = idea ? s.catalog.categories.flatMap((cat) => cat.criteria.filter((c) => idea.criteria.includes(c.id))) : []
  const tags = idea ? idea.tags.flatMap((t) => s.tagById.get(t) ?? []) : []
  const moment = new Date().getHours() < 15 ? 'Ce midi' : 'Ce soir'

  const segment = (t: number | null, label: string) => (
    <button
      key={t ?? 'tous'}
      type="button"
      aria-pressed={type === t}
      onClick={() => type !== t && choose(t)}
      className={`h-11 min-w-fit flex-1 shrink-0 rounded-[20px] px-3 text-sm whitespace-nowrap ${type === t ? 'bg-accent font-bold' : ''}`}
    >
      {label}
    </button>
  )

  return (
    <Screen
      header={<Header title="Au hasard" />}
      footerBorder={false}
      footer={
        idea && (
          <div className="flex flex-col gap-2.5">
            <Button className="w-full" onClick={() => setIdeaId(pickRandom(pool, idea.id)?.id ?? null)}>
              Une autre !
            </Button>
            <Button variant="secondary" className="w-full" onClick={() => setPlanning(true)}>
              Planifier
            </Button>
            <Button variant="secondary" className="w-full" onClick={() => go(`/idee/${idea.id}`)}>
              Voir l’idée
            </Button>
          </div>
        )
      }
    >
      <div className="mt-1 flex flex-col gap-2">
        <div
          ref={segments}
          role="group"
          aria-label="Type"
          className="flex gap-1 overflow-x-auto rounded-3xl bg-pastille p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {types.map((c) => segment(c.id, c.name))}
        </div>
        {applied.length > 0 && <p className="px-1 text-[13px] text-texte-2">Filtres appliqués : {applied.join(', ')}</p>}
      </div>

      {idea ? (
        <article className="mt-2 flex flex-col items-center gap-[18px] rounded-[28px] border-2 border-accent bg-carte px-6 py-8 text-center">
          <div className="flex size-[72px] items-center justify-center rounded-[22px] bg-filtre text-filtre-texte">
            <span className="text-[40px] leading-none" aria-hidden="true">🎲</span>
          </div>
          <p className="text-sm text-texte-2">{moment}, pourquoi pas…</p>
          <h2 className="font-titre text-[32px] leading-[1.15] font-bold text-balance break-words">{idea.name}</h2>
          {(crits.length > 0 || tags.length > 0) && (
            <div className="flex flex-wrap justify-center gap-1.5">
              {crits.map((c) => (
                <CritPill key={c.id} c={c} big />
              ))}
              {tags.map((t) => (
                <TagPill key={t.id} t={t} big />
              ))}
            </div>
          )}
          {idea.origin &&
            (/^https?:\/\//.test(idea.origin) ? (
              <a href={idea.origin} target="_blank" rel="noreferrer" className="hit max-w-full truncate text-sm text-filtre-texte underline">
                {originLabel(idea.origin)}
              </a>
            ) : (
              <p className="max-w-full text-sm break-words text-texte-2">
                <Linkify text={originLabel(idea.origin)} />
              </p>
            ))}
        </article>
      ) : (
        <div className="mt-2 flex flex-col items-center gap-[18px] rounded-[28px] border border-bordure bg-carte px-6 py-10 text-center">
          <div className="flex size-[72px] items-center justify-center rounded-[22px] bg-pastille text-texte-2">
            <span className="text-[40px] leading-none" aria-hidden="true">🎲</span>
          </div>
          <p className="text-[15px] font-semibold">Aucune idée pour ce type avec ces filtres</p>
        </div>
      )}

      {idea && <PlanIdeaSheet idea={idea} open={planning} onClose={() => setPlanning(false)} />}
    </Screen>
  )
}
