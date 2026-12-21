import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useParams, useSearchParams } from 'wouter'
import { findSimilar, matchesFilters, matchesQuery } from '../../shared/filter'
import { parseShare } from '../../shared/share'
import { IDEA_NAME_MAX, type Idea, type IdeaInput } from '../../shared/types'
import { api } from '../api'
import { TagInput } from '../components/TagInput'
import { useStore } from '../store'
import { Button, Chip, Header, inputClass, Label, Screen, useBack, useGo } from '../ui'

/**
 * Brouillon gardé quand on quitte le formulaire par le menu ☰ (pour créer un critère, par ex.)
 * et rendu au retour sur la même adresse, s'il a moins d'une heure.
 */
const DRAFT_KEY = 'popote-brouillon'
function takeDraft(at: string): IdeaInput | null {
  const raw = sessionStorage.getItem(DRAFT_KEY)
  if (!raw) return null
  const d = JSON.parse(raw) as { at: string; time: number; form: IdeaInput }
  if (d.at !== at) return null
  sessionStorage.removeItem(DRAFT_KEY)
  return Date.now() - d.time < 3_600_000 ? d.form : null
}

/** Ajout (/ajouter, aussi cible du partage Android) et modification (/idee/:id/modifier). */
export function IdeaForm() {
  const s = useStore()
  const go = useGo()
  const back = useBack()
  const { id } = useParams<{ id?: string }>()
  const [params] = useSearchParams()
  const existing = id ? s.ideas.find((i) => i.id === Number(id)) : undefined
  // Duplication (/ajouter?copie=<id>) : nouvelle idée préremplie avec celle d'origine.
  const source = params.get('copie') ? s.ideas.find((i) => i.id === Number(params.get('copie'))) : undefined

  const at = location.pathname + location.search
  const [form, setForm] = useState<IdeaInput>(() => {
    const draft = takeDraft(at)
    // Critères supprimés entre-temps : retirés.
    if (draft) return { ...draft, criteria: draft.criteria.filter((c) => s.criterionById.has(c)) }
    const from = existing ?? source
    if (from)
      return {
        name: from.name,
        origin: from.origin ?? '',
        note: from.note ?? '',
        criteria: from.criteria,
        tags: from.tags.flatMap((t) => s.tagById.get(t)?.name ?? []),
      }
    const shared = parseShare({ title: params.get('title'), text: params.get('text'), url: params.get('url') })
    return { name: shared.name, origin: shared.origin, note: '', criteria: [], tags: [] }
  })
  const [saving, setSaving] = useState(false)
  const similar = useMemo(() => findSimilar(form.name, s.ideas, existing?.id), [form.name, s.ideas, existing?.id])
  const set = (patch: Partial<IdeaInput>) => setForm((f) => ({ ...f, ...patch }))
  const latest = useRef(form)
  latest.current = form
  useEffect(() => {
    const save = () => sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ at, time: Date.now(), form: latest.current }))
    addEventListener('popote:leave', save)
    return () => removeEventListener('popote:leave', save)
  }, [at])

  if (id && !existing)
    return (
      <Screen header={<Header title="Idée introuvable" />}>
        <p className="text-texte-2">Cette idée n’existe plus ou a été supprimée.</p>
      </Screen>
    )

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || saving) return
    setSaving(true)
    try {
      const saved = existing ? await api<Idea>('PATCH', `/ideas/${existing.id}`, form) : await api<Idea>('POST', '/ideas', form)
      await Promise.all([s.reloadIdeas(), s.reloadCatalog()])
      if (existing) back()
      else {
        // Retour à la liste avec la nouvelle idée en tête : si la recherche ou les filtres la masquent, on les retire.
        if (!matchesQuery(saved, s.query) || !matchesFilters(saved, s.filters, s.categoryOf)) {
          s.setQuery('')
          s.setFilters({ criteria: [], tags: [] })
        }
        if (source) go(`/idee/${saved.id}`, { replace: true }) // la copie remplace le formulaire
        else if (history.state?.inApp) back()
        else go('/idees', { replace: true }) // arrivé par le partage Android
      }
    } catch (err) {
      s.fail(err)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <Screen
        header={<Header title={existing ? 'Modifier l’idée' : source ? 'Dupliquer l’idée' : 'Nouvelle idée'} />}
        footer={
          <Button type="submit" className="w-full" disabled={!form.name.trim() || saving}>
            Enregistrer
          </Button>
        }
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="name">Nom</Label>
          <input
            id="name"
            required
            autoFocus={!existing && (!form.name || !!source)}
            maxLength={IDEA_NAME_MAX}
            value={form.name}
            onChange={(e) => set({ name: e.target.value })}
            className={inputClass}
          />
          {similar && (
            <div role="status" className="rounded-xl bg-filtre px-3 py-2 text-[13px] text-filtre-texte">
              Idée similaire déjà présente : <strong>{similar.name}</strong>
            </div>
          )}
        </div>

        {s.catalog.categories.map(
          (cat) =>
            cat.criteria.length > 0 && (
              <fieldset key={cat.id} className="flex flex-col gap-2">
                <legend className="mb-2 text-[13px] font-semibold">{cat.name}</legend>
                <div className="flex flex-wrap gap-2">
                  {cat.criteria.map((c) => {
                    const on = form.criteria.includes(c.id)
                    return (
                      <Chip key={c.id} selected={on} onClick={() => set({ criteria: on ? form.criteria.filter((x) => x !== c.id) : [...form.criteria, c.id] })}>
                        {c.name}
                      </Chip>
                    )
                  })}
                </div>
              </fieldset>
            ),
        )}

        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">Étiquettes</span>
          <TagInput value={form.tags} onChange={(tags) => set({ tags })} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="origin">Origine</Label>
          <input
            id="origin"
            value={form.origin ?? ''}
            onChange={(e) => set({ origin: e.target.value })}
            placeholder="Lien, livre et page…"
            className={`${inputClass} text-[15px]`}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="note">Note</Label>
          <textarea
            id="note"
            rows={3}
            value={form.note ?? ''}
            onChange={(e) => set({ note: e.target.value })}
            placeholder="Astuces, variantes…"
            className="field-sizing-content min-h-16 w-full resize-none rounded-[14px] border border-bordure bg-carte px-3.5 py-2.5 text-[15px] outline-none placeholder:text-texte-2 focus:border-accent"
          />
        </div>
      </Screen>
    </form>
  )
}
