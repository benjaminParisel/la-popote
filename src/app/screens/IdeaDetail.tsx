import { useEffect, useState } from 'react'
import { useParams } from 'wouter'
import { today } from '../../shared/dates'
import { whenLabel } from '../../shared/planning'
import type { Slot } from '../../shared/types'
import { api } from '../api'
import { PlanIdeaSheet } from '../components/PlanIdeaSheet'
import { useStore } from '../store'
import { Button, Confirm, formatDate, Header, Icon, Linkify, Screen, TAB_BAR_SPACE, TabBar, useBack, useGo } from '../ui'

export function IdeaDetail() {
  const s = useStore()
  const go = useGo()
  const back = useBack()
  const { id } = useParams<{ id: string }>()
  const idea = s.ideas.find((i) => i.id === Number(id))
  const [upcoming, setUpcoming] = useState<{ date: string; slot: Slot }[] | null>(null)
  const [planning, setPlanning] = useState(false)
  // Idée ajoutée par quelqu'un d'autre depuis l'ouverture de l'app : on recharge avant de conclure.
  const [retried, setRetried] = useState(false)
  useEffect(() => {
    if (!idea && !retried) s.reloadIdeas().finally(() => setRetried(true))
  }, [idea, retried, s])

  if (!idea && !retried) return <div className="min-h-dvh" aria-busy="true" />
  if (!idea)
    return (
      <Screen header={<Header title="Idée introuvable" />}>
        <p className="text-texte-2">Cette idée n’existe plus ou a été supprimée.</p>
      </Screen>
    )

  const doDelete = async () => {
    try {
      await api('DELETE', `/ideas/${idea.id}`)
      await s.reloadIdeas()
      s.showToast('Idée supprimée', {
        label: 'Annuler',
        run: () => {
          api('POST', `/ideas/${idea.id}/restore`)
            .then(() => Promise.all([s.reloadIdeas(), s.reloadCatalog()]))
            .then(() => s.showToast('Idée restaurée'))
            .catch(s.fail)
        },
      })
      back()
    } catch (e) {
      s.fail(e)
    }
  }
  const askDelete = async () => {
    try {
      const meals = await api<{ date: string; slot: Slot }[]>('GET', `/ideas/${idea.id}/upcoming?from=${today()}`)
      if (meals.length) setUpcoming(meals)
      else await doDelete()
    } catch (e) {
      s.fail(e)
    }
  }

  const rows = s.catalog.categories
    .map((cat) => ({ cat, crits: cat.criteria.filter((c) => idea.criteria.includes(c.id)) }))
    .filter((r) => r.crits.length)
  const tags = idea.tags.flatMap((t) => s.tagById.get(t) ?? [])

  return (
    <Screen
      header={
        <Header
          title=""
          right={
            <span className="text-[13px] text-texte-2">
              Ajouté par {idea.createdByName} le {formatDate(idea.createdAt)}
            </span>
          }
        />
      }
    >
      <h2 className="font-titre text-[34px] leading-[1.1] font-bold text-balance break-words">{idea.name}</h2>

      {(rows.length > 0 || tags.length > 0) && (
        <dl className="flex flex-col gap-3">
          {rows.map(({ cat, crits }) => (
            <div key={cat.id} className="flex items-center gap-2.5">
              <dt className="w-24 shrink-0 text-[13px] text-texte-2">{cat.name}</dt>
              <dd className="flex flex-wrap gap-1.5">
                {crits.map((c) => (
                  <span key={c.id} className="rounded-[14px] bg-pastille px-[11px] py-[5px] text-sm font-medium">
                    {c.name}
                  </span>
                ))}
              </dd>
            </div>
          ))}
          {tags.length > 0 && (
            <div className="flex items-center gap-2.5">
              <dt className="w-24 shrink-0 text-[13px] text-texte-2">Étiquettes</dt>
              <dd className="flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <span key={t.id} className="rounded-[14px] border border-dashed border-texte-2 px-2.5 py-1 text-sm text-texte-2">
                    #{t.name}
                  </span>
                ))}
              </dd>
            </div>
          )}
        </dl>
      )}

      {idea.origin && (
        <section className="flex flex-col gap-1.5 rounded-[18px] border border-bordure bg-carte px-4 py-3.5">
          <h3 className="text-[13px] font-semibold">Origine</h3>
          <div className="flex min-h-7 items-center gap-1.5 text-[15px]">
            <span className="min-w-0">
              <Linkify text={idea.origin} />
            </span>
            {/https?:\/\//.test(idea.origin) && (
              <span className="shrink-0 text-filtre-texte">
                <Icon.external />
              </span>
            )}
          </div>
        </section>
      )}

      {idea.note && (
        <section className="flex flex-col gap-1.5 rounded-[18px] border border-bordure bg-carte px-4 py-3.5">
          <h3 className="text-[13px] font-semibold">Note</h3>
          <p className="text-[15px] leading-[1.45] whitespace-pre-line">
            <Linkify text={idea.note} />
          </p>
        </section>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <Button size="md" onClick={() => go(`/idee/${idea.id}/modifier`)}>
          Modifier
        </Button>
        <Button variant="secondary" size="md" onClick={() => setPlanning(true)}>
          Planifier
        </Button>
        <Button variant="secondary" size="md" onClick={() => go(`/ajouter?copie=${idea.id}`)}>
          Dupliquer
        </Button>
        <Button variant="secondary" size="md" onClick={askDelete}>
          Supprimer
        </Button>
      </div>

      <Confirm
        open={upcoming !== null}
        onClose={() => setUpcoming(null)}
        title={`Supprimer « ${idea.name} » ?`}
        onConfirm={() => {
          setUpcoming(null)
          // Laisse le dialogue refermer son entrée d'historique avant de revenir en arrière.
          setTimeout(doDelete, 50)
        }}
      >
        {upcoming && (
          <>
            Prévue {upcoming.map((m) => whenLabel(m.date, m.slot, today())).join(', ')}. Le planning affichera son nom barré. L’idée part dans la corbeille.
          </>
        )}
      </Confirm>

      <PlanIdeaSheet idea={idea} open={planning} onClose={() => setPlanning(false)} />
      {/* Place pour la barre d'onglets fixe. */}
      <div aria-hidden="true" className={`shrink-0 ${TAB_BAR_SPACE}`} />
      <TabBar />
    </Screen>
  )
}
