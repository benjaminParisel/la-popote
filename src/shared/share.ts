import { IDEA_NAME_MAX } from './types'

const URL_RE = /https?:\/\/\S+/

/**
 * Partage Android (share_target GET) → { nom, origine }.
 * Beaucoup d'applis mettent l'URL dans `text` plutôt que dans `url`.
 */
export function parseShare(p: { title?: string | null; text?: string | null; url?: string | null }): { name: string; origin: string } {
  const text = p.text?.trim() ?? ''
  const origin = p.url?.trim() || text.match(URL_RE)?.[0] || ''
  const rest = text.replace(URL_RE, '').trim()
  const name = (p.title?.trim() || rest).replace(/\s+/g, ' ').slice(0, IDEA_NAME_MAX)
  return { name, origin }
}
