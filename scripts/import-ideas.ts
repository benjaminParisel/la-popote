// Importe les idées de scripts/ideas.ts dans une base (locale ou production).
// Idempotent : une idée dont le nom (normalisé) existe déjà, même à la corbeille, est ignorée.
// Usage : DB_URL=… DB_TOKEN=… IMPORT_EMAIL=ton@email npm run db:import
import { createClient } from '@libsql/client'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { normalize } from '../src/shared/normalize'
import * as s from '../src/worker/schema'
import { IDEAS } from './ideas'

const url = process.env.DB_URL
const email = process.env.IMPORT_EMAIL?.trim().toLowerCase()
if (!url || !email?.includes('@')) {
  console.error('DB_URL et IMPORT_EMAIL obligatoires (IMPORT_EMAIL = « Ajouté par » des idées importées).')
  process.exit(1)
}
const db = drizzle(createClient({ url, authToken: process.env.DB_TOKEN }), { schema: s })

const criteria = new Map((await db.select().from(s.criteria)).map((c) => [c.name, c.id]))
const tags = new Map((await db.select().from(s.tags)).map((t) => [t.name, t.id]))
if (!criteria.size) {
  console.error('Aucun critère : lancer d’abord `npm run db:init`.')
  process.exit(1)
}
const missing = IDEAS.flatMap(([n, c, t]) => [...c.filter((x) => !criteria.has(x)), ...t.filter((x) => !tags.has(x))].map((x) => `« ${x} » (${n})`))
if (missing.length) {
  console.error(`Valeurs absentes de la base : ${missing.join(', ')}`)
  process.exit(1)
}

await db.insert(s.users).values({ email }).onConflictDoNothing()
const [user] = await db.select().from(s.users).where(eq(s.users.email, email))
const existing = new Set((await db.select({ n: s.ideas.nameNorm }).from(s.ideas)).map((r) => r.n))

let added = 0
const start = Date.now() - IDEAS.length * 1000
for (const [i, [name, crits, tg]] of IDEAS.entries()) {
  const nameNorm = normalize(name)
  if (existing.has(nameNorm)) continue
  existing.add(nameNorm)
  const at = start + i * 1000 // ordre de la liste conservé (la dernière apparaît en tête)
  const [idea] = await db.insert(s.ideas).values({ name, nameNorm, createdBy: user!.id, createdAt: at, updatedAt: at }).returning()
  await db.batch([
    db.insert(s.ideaCriteria).values(crits.map((c) => ({ ideaId: idea!.id, criterionId: criteria.get(c)! }))),
    ...(tg.length ? [db.insert(s.ideaTags).values(tg.map((t) => ({ ideaId: idea!.id, tagId: tags.get(t)! })))] : []),
  ])
  added++
}
console.log(`${added} idée(s) importée(s), ${IDEAS.length - added} déjà présente(s), sur ${url}`)
