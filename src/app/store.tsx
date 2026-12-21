import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { NO_FILTERS, type Filters } from '../shared/filter'
import type { Catalog, Category, Criterion, Idea, Me, Tag } from '../shared/types'
import { api, ApiError } from './api'

interface ToastState {
  id: number
  message: string
  action?: { label: string; run: () => void }
}

interface Store {
  me: Me
  setMe: (me: Me) => void
  ideas: Idea[]
  catalog: Catalog
  reloadIdeas: () => Promise<void>
  reloadCatalog: () => Promise<void>
  /** Incrémenté au retour au premier plan : les écrans qui chargent leurs données (planning) rechargent. */
  refreshKey: number
  /** Recherche et filtres de la liste, conservés tant que l'application reste ouverte. */
  query: string
  setQuery: (q: string) => void
  filters: Filters
  setFilters: (f: Filters) => void
  /** Tri de la liste Idées : derniers ajouts (ordre de l'API) ou alphabétique. */
  sort: 'recent' | 'alpha'
  setSort: (s: 'recent' | 'alpha') => void
  // Dérivés
  categoryOf: Map<number, number>
  criterionById: Map<number, Criterion>
  tagById: Map<number, Tag>
  drawCategory: Category | null
  toast: ToastState | null
  showToast: (message: string, action?: ToastState['action']) => void
  /** Affiche l'erreur d'une action (les ApiError portent un message lisible). */
  fail: (e: unknown) => void
}

const Ctx = createContext<Store | null>(null)

export const useStore = (): Store => {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider manquant')
  return s
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [ideas, setIdeas] = useState<Idea[] | null>(null)
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [sort, setSort] = useState<'recent' | 'alpha'>('recent')
  const [toast, setToast] = useState<ToastState | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const reloadIdeas = useCallback(async () => setIdeas(await api<Idea[]>('GET', '/ideas')), [])
  const reloadCatalog = useCallback(async () => setCatalog(await api<Catalog>('GET', '/catalog')), [])

  const load = useCallback(() => {
    setError(null)
    Promise.all([api<Me>('GET', '/me').then(setMe), reloadIdeas(), reloadCatalog()]).catch((e: unknown) =>
      setError(e instanceof ApiError ? e.message : 'Erreur de chargement'),
    )
  }, [reloadIdeas, reloadCatalog])
  useEffect(load, [load])

  // Retour au premier plan (PWA restée ouverte) : on récupère les changements des autres.
  // Si la session Access a expiré entre-temps, api() recharge la page vers la connexion.
  const [refreshKey, setRefreshKey] = useState(0)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      Promise.all([reloadIdeas(), reloadCatalog()]).catch(() => {})
      setRefreshKey((k) => k + 1)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reloadIdeas, reloadCatalog])

  // Filtres sur un critère ou une étiquette supprimé(e) ou fusionné(e) : on les retire.
  useEffect(() => {
    if (!catalog) return
    const crit = new Set(catalog.categories.flatMap((c) => c.criteria.map((k) => k.id)))
    const tg = new Set(catalog.tags.map((t) => t.id))
    setFilters((f) => {
      const next = { criteria: f.criteria.filter((id) => crit.has(id)), tags: f.tags.filter((id) => tg.has(id)) }
      return next.criteria.length === f.criteria.length && next.tags.length === f.tags.length ? f : next
    })
  }, [catalog])

  const showToast = useCallback((message: string, action?: ToastState['action']) => {
    clearTimeout(timer.current)
    setToast({ id: Date.now(), message, action })
    timer.current = setTimeout(() => setToast(null), action ? 6000 : 3000)
  }, [])
  const fail = useCallback((e: unknown) => showToast(e instanceof ApiError ? e.message : 'Une erreur est survenue'), [showToast])

  const derived = useMemo(() => {
    const cats = catalog?.categories ?? []
    const crits = cats.flatMap((c) => c.criteria)
    return {
      categoryOf: new Map(crits.map((c) => [c.id, c.categoryId])),
      criterionById: new Map(crits.map((c) => [c.id, c])),
      tagById: new Map((catalog?.tags ?? []).map((t) => [t.id, t])),
      drawCategory: cats.find((c) => c.isDraw) ?? null,
    }
  }, [catalog])

  if (error)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p>{error}</p>
        <button className="h-12 rounded-full bg-accent px-6 font-bold" onClick={load}>
          Réessayer
        </button>
      </div>
    )
  if (!me || !ideas || !catalog) return <div className="min-h-dvh" aria-busy="true" />

  return (
    <Ctx.Provider
      value={{
        me, setMe, ideas, catalog, reloadIdeas, reloadCatalog, refreshKey,
        query, setQuery, filters, setFilters, sort, setSort, ...derived, toast, showToast, fail,
      }}
    >
      {children}
    </Ctx.Provider>
  )
}
