import { fromIso, toIso } from '../shared/dates'
import type { Db, Env } from './db'

export interface AppEnv {
  Bindings: Env
  Variables: { db: Db; user: { id: number; email: string; firstName: string | null } }
}

export class HttpError extends Error {
  constructor(
    public status: 400 | 401 | 404 | 409,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message)
  }
}

export const bad = (msg: string) => new HttpError(400, msg)
export const notFound = () => new HttpError(404, 'Introuvable')

/** Texte optionnel nettoyé ; null si vide. */
export function optText(v: unknown, field: string, max = 5000): string | null {
  if (v === undefined || v === null) return null
  if (typeof v !== 'string') throw bad(`${field} invalide`)
  const t = v.trim()
  if (t.length > max) throw bad(`${field} : ${max} caractères maximum`)
  return t || null
}

export function reqText(v: unknown, field: string, max: number): string {
  const t = optText(v, field, max)
  if (!t) throw bad(`${field} obligatoire`)
  return t
}

export function idList(v: unknown, field: string): number[] {
  if (v === undefined) return []
  if (!Array.isArray(v) || !v.every((x) => Number.isInteger(x) && x > 0)) throw bad(`${field} invalide`)
  return [...new Set(v as number[])]
}

export function intParam(v: string | undefined): number {
  const n = Number(v)
  if (!Number.isInteger(n) || n <= 0) throw notFound()
  return n
}

export function isoDate(v: unknown): string {
  // Aller-retour par une vraie date : refuse aussi le 31 février.
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || toIso(fromIso(v)) !== v) throw bad('Date invalide')
  return v
}

export async function body(req: { json: () => Promise<unknown>; header: (name: string) => string | undefined }): Promise<Record<string, unknown>> {
  if (!req.header('Content-Type')?.startsWith('application/json')) throw bad('Corps JSON attendu')
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw bad('Corps JSON attendu')
  return b as Record<string, unknown>
}

/** Erreur de contrainte SQLite (unicité, check) → 409. */
export const isConstraintError = (e: unknown): boolean =>
  /SQLITE_CONSTRAINT|UNIQUE constraint|CHECK constraint/i.test(String((e as { message?: string })?.message ?? e) + String((e as { cause?: unknown })?.cause ?? ''))
