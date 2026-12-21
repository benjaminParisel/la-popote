import { createApp } from './app'
import { remoteJwks } from './auth'
import { dbFromEnv, type Env } from './db'
import { purgeTrash } from './purge'

const app = createApp({ db: dbFromEnv, jwks: remoteJwks })

export default {
  fetch: app.fetch,
  // Cron Trigger quotidien (wrangler.jsonc) : purge de la corbeille.
  async scheduled(_event, env) {
    const n = await purgeTrash(dbFromEnv(env))
    console.log(`Corbeille : ${n} idée(s) effacée(s)`)
  },
} satisfies ExportedHandler<Env>
