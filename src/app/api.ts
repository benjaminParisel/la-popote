export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data: Record<string, unknown> = {},
  ) {
    super(message)
  }
}

const RELOAD_KEY = 'popote-reload-at'

/**
 * Session Access expirée (redirection, réponse non JSON, erreur réseau) : on recharge la page
 * entière pour qu'Access affiche sa connexion. Garde-fou : pas plus d'un rechargement par 20 s.
 */
function sessionExpired(): never {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
  if (Date.now() - last > 20_000) {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
    location.reload()
  }
  throw new ApiError(0, 'Connexion impossible. Vérifie le réseau puis réessaie.')
}

export async function api<T = void>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      // X-Popote : exigé par l'API sur les écritures (anti-CSRF).
      headers: body === undefined ? { 'X-Popote': '1' } : { 'X-Popote': '1', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      redirect: 'manual',
    })
  } catch {
    sessionExpired()
  }
  if (res.type === 'opaqueredirect' || res.redirected || res.status === 401) sessionExpired()
  if (res.status === 204) return undefined as T
  if (!res.headers.get('content-type')?.includes('application/json')) sessionExpired()
  const data = (await res.json()) as Record<string, unknown>
  if (!res.ok) throw new ApiError(res.status, String(data.error ?? 'Erreur'), data)
  return data as T
}
