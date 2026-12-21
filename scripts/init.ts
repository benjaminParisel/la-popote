// Initialise une base (locale ou de production) avec les critères et étiquettes par défaut.
// Sans effet si des catégories existent déjà. Base cible : DB_URL / DB_TOKEN (obligatoires).
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as s from '../src/worker/schema'
import { insertDefaults } from './defaults'

const url = process.env.DB_URL
if (!url) {
  console.error('DB_URL manquant (ex. : DB_URL=http://127.0.0.1:8080 npm run db:init)')
  process.exit(1)
}
const db = drizzle(createClient({ url, authToken: process.env.DB_TOKEN }), { schema: s })
console.log((await insertDefaults(db)) ? `Critères par défaut créés sur ${url}` : 'Déjà initialisée : rien à faire.')
