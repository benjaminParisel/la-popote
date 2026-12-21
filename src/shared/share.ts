import { normalize } from './normalize'
import { IDEA_NAME_MAX } from './types'

const URL_RE = /https?:\/\/\S+/

/** « cookomix » pour https://www.cookomix.com/… */
const siteOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '').split('.')[0] ?? ''
  } catch {
    return ''
  }
}

/** Nom tiré de l'adresse : …/recettes/curry-de-boeuf-thermomix/ → « Curry de boeuf thermomix » (sans accents). */
const fromSlug = (url: string) => {
  try {
    const seg = new URL(url).pathname.split('/').filter(Boolean).at(-1) ?? ''
    if (!seg.includes('-')) return ''
    const s = decodeURIComponent(seg).replace(/\.\w+$/, '').replace(/[-_]+/g, ' ')
    return s.charAt(0).toUpperCase() + s.slice(1)
  } catch {
    return ''
  }
}

/**
 * Partage Android (share_target GET) → { nom, origine }.
 * Beaucoup d'applis mettent l'URL dans `text` plutôt que dans `url`, et certains sites
 * envoient leur propre nom comme titre (« Cookomix ») : on prend alors le texte, sinon l'adresse.
 */
export function parseShare(p: { title?: string | null; text?: string | null; url?: string | null }): { name: string; origin: string } {
  const text = p.text?.trim() ?? ''
  const origin = p.url?.trim() || text.match(URL_RE)?.[0] || ''
  const site = siteOf(origin)
  const clean = (s: string) => {
    let n = s.replace(/\s+/g, ' ').trim()
    // « Curry de boeuf au Thermomix - Cookomix » : suffixe du nom du site retiré.
    const sep = n.match(/\s+[-|–—]\s+([^-|–—]+)$/)
    if (site && sep && normalize(sep[1]!).replace(/\s/g, '').includes(site)) n = n.slice(0, sep.index)
    if (site === 'cookomix') n = n.replace(/\s+(?:au\s+)?thermomix$/i, '')
    return site && normalize(n).replace(/\s/g, '') === site ? '' : n
  }
  const name = [p.title ?? '', text.replace(URL_RE, ''), fromSlug(origin)].map(clean).find(Boolean) ?? ''
  return { name: name.slice(0, IDEA_NAME_MAX), origin }
}
