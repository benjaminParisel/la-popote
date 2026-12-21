// Boîte unique de l'écran « Critères et étiquettes » : nommer (créer, renommer) puis, au besoin,
// confirmer (supprimer, fusionner) sans refermer la boîte, pour garder une seule entrée d'historique.
import { useState, type FormEvent, type ReactNode } from 'react'
import { TAG_NAME_MAX, type Category, type Criterion, type Tag } from '../../shared/types'
import { api, ApiError } from '../api'
import { useStore } from '../store'
import { Button, Dialog, inputClass, plural } from '../ui'

export type CatalogModal =
  | { kind: 'newCat' }
  | { kind: 'cat'; cat: Category }
  | { kind: 'newCrit'; cat: Category }
  | { kind: 'crit'; crit: Criterion }
  | { kind: 'tag'; tag: Tag }

interface Ask {
  title: string
  body: ReactNode
  label: string
  danger: boolean
  run: () => Promise<unknown>
  done: string
}

const errText = (e: unknown) => (e instanceof ApiError ? e.message : 'Une erreur est survenue')

/** « 15 idées utilisent ce critère. » / « 1 idée utilise ce critère. » */
const uses = (n: number, what: string) => `${plural(n, 'idée')} ${n > 1 ? 'utilisent' : 'utilise'} ${what}.`

const TITLES = { newCat: 'Nouvelle catégorie', cat: 'Modifier la catégorie', newCrit: 'Nouveau critère', crit: 'Renommer le critère', tag: 'Renommer l’étiquette' }

/** À monter seulement quand une boîte est ouverte : `{modal && <CatalogDialog modal={modal} … />}`. */
export function CatalogDialog({ modal, onClose }: { modal: CatalogModal; onClose: () => void }) {
  const s = useStore()
  const initial = modal.kind === 'cat' ? modal.cat.name : modal.kind === 'crit' ? modal.crit.name : modal.kind === 'tag' ? modal.tag.name : ''
  const [name, setName] = useState(initial)
  // Emoji de la carte d'accueil (catégories seulement).
  const withEmoji = modal.kind === 'cat' || modal.kind === 'newCat'
  const initialEmoji = modal.kind === 'cat' ? (modal.cat.emoji ?? '') : ''
  const [emoji, setEmoji] = useState(initialEmoji)
  const [error, setError] = useState<string | null>(null)
  const [ask, setAsk] = useState<Ask | null>(null)
  const [busy, setBusy] = useState(false)

  /** Après une modification : fermer, recharger, prévenir. */
  const finish = async (toast: string, ideasToo: boolean) => {
    onClose()
    await Promise.all([s.reloadCatalog(), ideasToo ? s.reloadIdeas() : null])
    s.showToast(toast)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n || busy) return
    const em = emoji.trim()
    if (n === initial && em === initialEmoji) return onClose()
    setBusy(true)
    setError(null)
    try {
      if (modal.kind === 'newCat') await api('POST', '/categories', { name: n, emoji: em })
      else if (modal.kind === 'cat') await api('PATCH', `/categories/${modal.cat.id}`, { ...(n !== initial && { name: n }), emoji: em })
      else if (modal.kind === 'newCrit') await api('POST', '/criteria', { categoryId: modal.cat.id, name: n })
      else if (modal.kind === 'crit') await api('PATCH', `/criteria/${modal.crit.id}`, { name: n })
      else await api('PATCH', `/tags/${modal.tag.id}`, { name: n })
      // Un renommage change les noms affichés sur les idées, mais elles ne portent que des identifiants.
      await finish(modal.kind === 'newCat' || modal.kind === 'newCrit' ? `« ${n} » ajouté` : n === initial ? `« ${n} » modifiée` : `Renommé en « ${n} »`, false)
    } catch (err) {
      setBusy(false)
      const target = err instanceof ApiError && err.status === 409 ? (err.data.target as { id: number; name: string } | undefined) : undefined
      if (modal.kind === 'tag' && target) {
        const tag = modal.tag
        setAsk({
          title: `Fusionner avec #${target.name} ?`,
          body: (
            <>
              L’étiquette #{target.name} existe déjà. {tag.count > 0 ? `Les ${plural(tag.count, 'idée')} de #${tag.name} la recevront, et ` : ''}#{tag.name} disparaîtra.
            </>
          ),
          label: 'Fusionner',
          danger: false,
          run: () => api('PATCH', `/tags/${tag.id}`, { name: n, merge: true }),
          done: `#${tag.name} fusionnée avec #${target.name}`,
        })
      } else setError(errText(err))
    }
  }

  const confirm = async () => {
    if (!ask || busy) return
    setBusy(true)
    try {
      await ask.run()
      await finish(ask.done, true)
    } catch (err) {
      onClose()
      s.fail(err)
    }
  }

  const useForDraw = async () => {
    if (modal.kind !== 'cat' || busy) return
    setBusy(true)
    try {
      await api('PATCH', `/categories/${modal.cat.id}`, { isDraw: true })
      await finish(`« Au hasard » utilise maintenant « ${modal.cat.name} »`, false)
    } catch (err) {
      setBusy(false)
      setError(errText(err))
    }
  }

  const askDelete = () => {
    if (modal.kind === 'crit') {
      const { crit } = modal
      setAsk({
        title: `Supprimer « ${crit.name} » ?`,
        body:
          crit.count > 0
            ? `${uses(crit.count, 'ce critère')} Il sera retiré de ${crit.count > 1 ? 'ces idées, qui resteront' : 'cette idée, qui restera'} dans la liste.`
            : 'Aucune idée n’utilise ce critère.',
        label: 'Supprimer',
        danger: true,
        run: () => api('DELETE', `/criteria/${crit.id}`),
        done: `« ${crit.name} » supprimé`,
      })
    } else if (modal.kind === 'tag') {
      const { tag } = modal
      setAsk({
        title: `Supprimer #${tag.name} ?`,
        body:
          tag.count > 0
            ? `${uses(tag.count, 'cette étiquette')} Elle sera retirée de ${tag.count > 1 ? 'ces idées, qui resteront' : 'cette idée, qui restera'} dans la liste.`
            : 'Aucune idée n’utilise cette étiquette.',
        label: 'Supprimer',
        danger: true,
        run: () => api('DELETE', `/tags/${tag.id}`),
        done: `#${tag.name} supprimée`,
      })
    } else if (modal.kind === 'cat') {
      const { cat } = modal
      // Idées distinctes ayant au moins un critère de la catégorie.
      const n = s.ideas.filter((i) => i.criteria.some((c) => s.categoryOf.get(c) === cat.id)).length
      setAsk({
        title: `Supprimer « ${cat.name} » ?`,
        body: (
          <div className="flex flex-col gap-2">
            {cat.criteria.length > 0 && (
              <p>
                {cat.criteria.length > 1 ? 'Ses critères seront supprimés aussi' : 'Son critère sera supprimé aussi'} : {cat.criteria.map((c) => c.name).join(', ')}.
              </p>
            )}
            {n > 0 && (
              <p>
                {uses(n, cat.criteria.length > 1 ? 'ces critères' : 'ce critère')} {cat.criteria.length > 1 ? 'Ils seront retirés' : 'Il sera retiré'} de{' '}
                {n > 1 ? 'ces idées, qui resteront' : 'cette idée, qui restera'} dans la liste.
              </p>
            )}
            {cat.isDraw && <p>« Au hasard » ne proposera plus que « Tous » jusqu’au choix d’une autre catégorie.</p>}
          </div>
        ),
        label: 'Supprimer',
        danger: true,
        run: () => api('DELETE', `/categories/${cat.id}`),
        done: `« ${cat.name} » supprimée`,
      })
    }
  }

  if (ask)
    return (
      <Dialog open onClose={onClose} title={ask.title}>
        <div className="text-[15px] leading-[1.45]">{ask.body}</div>
        <div className="mt-1.5 flex gap-2.5">
          <Button variant="secondary" size="md" className="flex-1" onClick={onClose}>
            Annuler
          </Button>
          <Button variant={ask.danger ? 'danger' : 'primary'} size="md" className="flex-1" disabled={busy} onClick={confirm}>
            {ask.label}
          </Button>
        </div>
      </Dialog>
    )

  const isNew = modal.kind === 'newCat' || modal.kind === 'newCrit'
  return (
    <Dialog open onClose={onClose} title={TITLES[modal.kind]}>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        {modal.kind === 'newCrit' && <p className="-mt-2 text-sm text-texte-2">Dans « {modal.cat.name} »</p>}
        <div className="flex flex-col gap-1.5">
          <div className="flex gap-2">
          {withEmoji && (
            <input
              aria-label="Emoji (carte de l’accueil)"
              title="Emoji affiché sur la carte de l’accueil"
              maxLength={16}
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              placeholder="🙂"
              className={`${inputClass.replace('w-full', 'w-16')} shrink-0 text-center text-2xl`}
            />
          )}
          <input
            autoFocus
            aria-label="Nom"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'catalog-error' : undefined}
            maxLength={modal.kind === 'tag' ? TAG_NAME_MAX : 60}
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            placeholder={modal.kind === 'newCat' ? 'Ex. : Saison' : modal.kind === 'newCrit' ? 'Ex. : Barbecue' : undefined}
            className={inputClass}
          />
          </div>
          {withEmoji && <p className="text-[13px] text-texte-2">Emoji affiché sur la carte de l’accueil (facultatif).</p>}
          {error && (
            <p id="catalog-error" role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          )}
        </div>
        <div className="flex gap-2.5">
          <Button type="button" variant="secondary" size="md" className="flex-1" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" size="md" className="flex-1" disabled={!name.trim() || busy}>
            {isNew ? 'Ajouter' : 'Enregistrer'}
          </Button>
        </div>
        {(modal.kind === 'cat' || modal.kind === 'crit' || modal.kind === 'tag') && (
          <div className="-mb-2 flex flex-col border-t border-bordure pt-1">
            {modal.kind === 'cat' && !modal.cat.isDraw && (
              <button type="button" onClick={useForDraw} disabled={busy} className="h-11 text-left text-[15px] font-semibold text-filtre-texte">
                Utiliser pour « Au hasard »
              </button>
            )}
            <button type="button" onClick={askDelete} disabled={busy} className="h-11 text-left text-[15px] font-semibold text-danger">
              {{ cat: 'Supprimer la catégorie', crit: 'Supprimer le critère', tag: 'Supprimer l’étiquette' }[modal.kind]}
            </button>
          </div>
        )}
      </form>
    </Dialog>
  )
}
