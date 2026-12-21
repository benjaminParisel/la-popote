import { createClient } from '@libsql/client/web'
import { drizzle } from 'drizzle-orm/libsql/web'
import type { LibSQLDatabase } from 'drizzle-orm/libsql'
import * as schema from './schema'

export type Db = LibSQLDatabase<typeof schema>

export interface Env {
  TURSO_DATABASE_URL: string
  TURSO_AUTH_TOKEN?: string
  ACCESS_TEAM_DOMAIN: string
  ACCESS_AUD: string
  /** Local uniquement : lu seulement si import.meta.env.DEV (code absent du build de prod). */
  DEV_USER_EMAIL?: string
}

export const dbFromEnv = (env: Env): Db =>
  drizzle(createClient({ url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN || undefined }), { schema })
