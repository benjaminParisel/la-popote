import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import type { JWTVerifyGetKey } from 'jose'
import { requestEmail } from './auth'
import type { Db, Env } from './db'
import { HttpError, isConstraintError, type AppEnv } from './http'
import { catalogRoutes } from './routes/catalog'
import { ideasRoutes, trashRoutes } from './routes/ideas'
import { me } from './routes/me'
import { planningRoutes } from './routes/planning'
import { users } from './schema'

export interface Deps {
  db: (env: Env) => Db
  jwks: (env: Env) => JWTVerifyGetKey
}

export function createApp(deps: Deps) {
  const app = new Hono<AppEnv>().basePath('/api')

  // Anti-CSRF : toute écriture doit porter l'en-tête X-Popote (impossible depuis un formulaire
  // d'un autre site, et un fetch d'un autre site avec cet en-tête exige un preflight CORS refusé).
  app.use(async (c, next) => {
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD' && c.req.header('X-Popote') !== '1') return c.json({ error: 'Requête refusée' }, 403)
    await next()
  })

  // Toutes les routes /api : identité vérifiée, utilisateur créé à sa première requête.
  app.use(async (c, next) => {
    const email = await requestEmail(c.req.raw, c.env, deps.jwks)
    if (!email) return c.json({ error: 'Non authentifié' }, 401)
    const db = deps.db(c.env)
    const cols = { id: users.id, email: users.email, firstName: users.firstName }
    let [user] = await db.select(cols).from(users).where(eq(users.email, email))
    if (!user) {
      await db.insert(users).values({ email }).onConflictDoNothing()
      ;[user] = await db.select(cols).from(users).where(eq(users.email, email))
    }
    c.set('db', db)
    c.set('user', user!)
    await next()
  })

  app.route('/me', me)
  app.route('/ideas', ideasRoutes)
  app.route('/trash', trashRoutes)
  app.route('/', catalogRoutes)
  app.route('/', planningRoutes)

  app.notFound((c) => c.json({ error: 'Introuvable' }, 404))
  app.onError((e, c) => {
    if (e instanceof HttpError) return c.json({ error: e.message, ...e.extra }, e.status)
    if (isConstraintError(e)) return c.json({ error: 'Ce nom existe déjà' }, 409)
    console.error(e)
    return c.json({ error: 'Erreur serveur' }, 500)
  })
  return app
}
