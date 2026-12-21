// Composants d'interface partagés (valeurs tirées de docs/maquettes/*.html).
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import type { Criterion, Tag } from '../shared/types'

// ---------- Icônes (traits 24×24 des maquettes)

const svg = (d: ReactNode, size = 22, sw = 2) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
)
export const Icon = {
  back: () => svg(<path d="M15 5l-7 7 7 7" />),
  menu: () => svg(<path d="M4 7h16M4 12h16M4 17h16" />, 20),
  search: () => svg(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>, 18),
  plus: () => svg(<path d="M12 5v14M5 12h14" />, 26, 2.4),
  filters: () => svg(<path d="M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4" />, 18),
  dice: ({ size = 20 }: { size?: number }) => svg(<><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9" r="1.2" fill="currentColor" /><circle cx="15" cy="15" r="1.2" fill="currentColor" /><circle cx="15" cy="9" r="1.2" fill="currentColor" /><circle cx="9" cy="15" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /></>, size, 1.8),
  home: () => svg(<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" />, 20),
  list: () => svg(<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />, 20),
  calendar: ({ size = 20 }: { size?: number }) => svg(<><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>, size),
  external: () => svg(<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />, 16),
  chevron: () => svg(<path d="M9 5l7 7-7 7" />, 16),
  left: () => svg(<path d="M15 5l-7 7 7 7" />, 20),
  right: () => svg(<path d="M9 5l7 7-7 7" />, 20),
  check: () => svg(<path d="M5 12l5 5 9-10" />, 16, 2.6),
  grip: () => svg(<><circle cx="9" cy="6" r="1" fill="currentColor" /><circle cx="15" cy="6" r="1" fill="currentColor" /><circle cx="9" cy="12" r="1" fill="currentColor" /><circle cx="15" cy="12" r="1" fill="currentColor" /><circle cx="9" cy="18" r="1" fill="currentColor" /><circle cx="15" cy="18" r="1" fill="currentColor" /></>, 16),
  x: () => svg(<path d="M6 6l12 12M18 6L6 18" />, 18),
}

// ---------- Navigation

/** Retour : historique de l'app si on y est venu par navigation, sinon accueil. */
export function useBack(fallback = '/') {
  const [, navigate] = useLocation()
  return () => (history.state?.inApp ? history.back() : navigate(fallback, { replace: true }))
}

/** navigate() qui marque l'entrée d'historique comme interne (pour useBack). */
export function useGo() {
  const [, navigate] = useLocation()
  return (to: string, opts: { replace?: boolean } = {}) => navigate(to, { ...opts, state: { inApp: true } })
}

let skipBack = false
/** Panneaux ouverts, du plus ancien au plus récent : le retour ne ferme que le dernier. */
const sheets: { close: () => void }[] = []
/** Retours déclenchés par l'app elle-même (fermeture par bouton) : à ne pas traiter comme un appui sur retour. */
let ownBacks = 0
if (typeof window !== 'undefined')
  addEventListener('popstate', () => {
    if (ownBacks > 0) return void ownBacks--
    sheets.pop()?.close()
  })

/**
 * Panneau ou dialogue ouvert = une entrée d'historique : le bouton retour d'Android le ferme.
 * Fermeture par l'app → history.back(). Pour naviguer depuis un panneau, utiliser `useLeaveSheet`.
 */
export function useBackClose(open: boolean, onClose: () => void) {
  const ref = useRef(onClose)
  ref.current = onClose
  useEffect(() => {
    if (!open) return
    const entry = { close: () => ref.current() }
    sheets.push(entry)
    history.pushState({ ...history.state, sheet: true }, '')
    return () => {
      const i = sheets.indexOf(entry)
      if (i < 0) return // déjà retiré par un appui sur retour
      sheets.splice(i, 1)
      if (skipBack) skipBack = false
      else {
        ownBacks++
        history.back()
      }
    }
  }, [open])
}
/** Quitte un panneau ouvert vers une autre page (remplace l'entrée du panneau au lieu d'y revenir). */
export function useLeaveSheet() {
  const go = useGo()
  return (to: string) => {
    skipBack = true
    go(to, { replace: true })
  }
}

// ---------- Mise en page

/** Bouton « Au hasard » de l'en-tête (accueil, liste Idées). */
export function DrawButton({ to = '/hasard' }: { to?: string }) {
  const go = useGo()
  return (
    <button type="button" onClick={() => go(to)} className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-pastille px-3.5 text-sm font-semibold">
      <span className="text-lg leading-none" aria-hidden="true">🎲</span>
      Au hasard
    </button>
  )
}

/** Bouton ☰ et son menu (Critères et étiquettes, Corbeille, Réglages). */
export function MainMenu() {
  const [open, setOpen] = useState(false)
  const leave = useLeaveSheet()
  const [location] = useLocation()
  return (
    <>
      <button type="button" aria-label="Menu" onClick={() => setOpen(true)} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-pastille">
        <Icon.menu />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)}>
        <nav className="flex flex-col overflow-hidden rounded-[18px] border border-bordure bg-carte">
          {[
            ['/criteres', 'Critères et étiquettes'],
            ['/corbeille', 'Corbeille'],
            ['/reglages', 'Réglages'],
          ]
            .filter(([to]) => to !== location)
            .map(([to, label]) => (
              <button
                type="button"
                key={to}
                onClick={() => {
                  // Formulaire en cours : il garde son brouillon pour le retour (voir IdeaForm).
                  dispatchEvent(new Event('popote:leave'))
                  leave(to!)
                }}
                className="flex h-14 items-center justify-between border-b border-bordure px-4 text-left text-[15px] font-medium last:border-0"
              >
                {label}
                <Icon.chevron />
              </button>
            ))}
        </nav>
      </Sheet>
    </>
  )
}


export function Header({ title, right, onBack }: { title: ReactNode; right?: ReactNode; onBack?: () => void }) {
  const back = useBack()
  return (
    <div className="flex items-center gap-2 px-5 pt-5">
      <button type="button" aria-label="Retour" onClick={onBack ?? back} className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full">
        <Icon.back />
      </button>
      <h1 className="font-titre min-w-0 flex-1 truncate text-2xl font-bold">{title}</h1>
      {right}
      <MainMenu />
    </div>
  )
}

/** Écran : contenu défilant + barre d'actions fixe en bas (style « Enregistrer »). */
export function Screen({ header, children, footer, footerBorder = true }: { header: ReactNode; children: ReactNode; footer?: ReactNode; footerBorder?: boolean }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
      {header}
      <main className="flex flex-1 flex-col gap-4 px-5 pt-4 pb-6">{children}</main>
      {footer && (
        <div className={`sticky bottom-0 bg-fond px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))] ${footerBorder ? 'border-t border-bordure' : ''}`}>
          {footer}
        </div>
      )}
    </div>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger'; size?: 'lg' | 'md' }
export function Button({ variant = 'primary', size = 'lg', className = '', ...p }: BtnProps) {
  const v = {
    primary: 'bg-accent font-bold border-0',
    secondary: 'bg-carte border border-bordure font-semibold',
    danger: 'bg-danger text-white font-bold border-0',
  }[variant]
  const h = size === 'lg' ? 'h-[52px] text-base' : 'h-12 text-[15px]'
  return <button {...p} className={`${h} rounded-full px-5 text-texte disabled:opacity-50 ${v} ${variant === 'danger' ? 'text-white' : ''} ${className}`} />
}

export const Label = ({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) => (
  <label htmlFor={htmlFor} className="text-[13px] font-semibold">
    {children}
  </label>
)

export const inputClass =
  'h-12 w-full rounded-[14px] border border-bordure bg-carte px-3.5 text-base text-texte outline-none placeholder:text-texte-2 focus:border-2 focus:border-accent focus:px-[13px]'

// ---------- Pastilles

/** Critère affiché sur une carte (pastille pleine). */
export const CritPill = ({ c, big }: { c: Pick<Criterion, 'name'>; big?: boolean }) => (
  <span className={`rounded-[10px] bg-pastille font-medium ${big ? 'px-2.5 py-1 text-[13px]' : 'px-[9px] py-[3px] text-xs'}`}>{c.name}</span>
)
/** Étiquette affichée sur une carte (bord pointillé, « # »). */
export const TagPill = ({ t, big }: { t: Pick<Tag, 'name'>; big?: boolean }) => (
  <span className={`rounded-[10px] border border-dashed border-texte-2 text-texte-2 ${big ? 'px-[9px] py-[3px] text-[13px]' : 'px-2 py-0.5 text-xs'}`}>#{t.name}</span>
)

/** Pastille sélectionnable (formulaire, filtres). Zone tactile étendue à 44 px. */
export function Chip({ selected, dashed, onClick, children }: { selected: boolean; dashed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`hit rounded-2xl border px-3 py-2 text-sm ${
        selected ? 'border-accent bg-accent font-semibold' : `bg-carte ${dashed ? 'border-dashed border-texte-2' : 'border-bordure'}`
      }`}
    >
      {children}
      {selected && ' ✓'}
    </button>
  )
}

// ---------- Panneaux

/** Panneau qui monte du bas (filtres, remplir un repas…). */
export function Sheet({ open, onClose, children, footer, height }: { open: boolean; onClose: () => void; children: ReactNode; footer?: ReactNode; height?: string }) {
  useBackClose(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-texte/45" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[90dvh] max-w-[480px] flex-col rounded-t-[28px] bg-fond"
        style={height ? { height } : undefined}
      >
        <div className="mx-auto mt-3 h-[5px] w-10 shrink-0 rounded-[3px] bg-[#D9CDA0]" />
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pt-4 pb-4">{children}</div>
        {footer && <div className="border-t border-bordure px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  )
}

/** Boîte centrée (confirmation de suppression, nommer un jour). */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode }) {
  useBackClose(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <div className="absolute inset-0 bg-texte/50" onClick={onClose} />
      <div role="dialog" aria-modal="true" className="relative flex w-full max-w-[400px] flex-col gap-3.5 rounded-3xl bg-fond p-6">
        <h2 className="font-titre text-[22px] font-bold">{title}</h2>
        {children}
      </div>
    </div>
  )
}

export function Confirm({
  open, onClose, title, children, confirmLabel = 'Supprimer', onConfirm,
}: { open: boolean; onClose: () => void; title: ReactNode; children?: ReactNode; confirmLabel?: string; onConfirm: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      {children && <div className="text-[15px] leading-[1.45]">{children}</div>}
      <div className="mt-1.5 flex gap-2.5">
        <Button variant="secondary" size="md" className="flex-1" onClick={onClose}>
          Annuler
        </Button>
        <Button variant="danger" size="md" className="flex-1" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}

/** Barre d'onglets Accueil / Idées / Planning (visible sur ces trois écrans seulement). */
type Tab = 'accueil' | 'idees' | 'planning'
export function TabBar({ current }: { current: Tab }) {
  const go = useGo()
  const tab = (id: Tab, to: string, icon: ReactNode, label: string) => (
    <a
      href={to}
      aria-current={current === id ? 'page' : undefined}
      onClick={(e) => {
        e.preventDefault()
        if (current === id) return
        // L'accueil est la racine : en partir empile une entrée (le retour y ramène),
        // passer d'un autre onglet à l'autre la remplace, revenir à l'accueil dépile.
        if (current === 'accueil') go(to)
        else if (id !== 'accueil') go(to, { replace: true })
        else if (history.state?.inApp) history.back()
        else go(to, { replace: true })
      }}
      className={`flex flex-col items-center justify-center gap-0.5 rounded-[22px] text-[13px] ${current === id ? 'bg-accent font-bold' : 'font-medium'}`}
    >
      {icon}
      {label}
    </a>
  )
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto grid h-[calc(76px+env(safe-area-inset-bottom))] max-w-[480px] grid-cols-3 gap-2 border-t border-bordure bg-carte px-4 pt-2 pb-[max(10px,env(safe-area-inset-bottom))]">
      {tab('accueil', '/', <Icon.home />, 'Accueil')}
      {tab('idees', '/idees', <Icon.list />, 'Idées')}
      {tab('planning', '/planning', <Icon.calendar />, 'Planning')}
    </nav>
  )
}
export const TAB_BAR_SPACE = 'pb-[calc(76px+env(safe-area-inset-bottom))]'

// ---------- Divers

/** Rend les URL d'un texte cliquables (ouvertes dans le navigateur). */
export function Linkify({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g)
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="font-semibold break-all text-filtre-texte underline">
            {p.replace(/^https?:\/\/(www\.)?/, '')}
          </a>
        ) : (
          p
        ),
      )}
    </>
  )
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`

export const formatDate = (ms: number) => new Date(ms).toLocaleDateString('fr-FR')
