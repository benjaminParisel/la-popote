// Garde-fou avant `wrangler deploy` (lancé par `npm run deploy`).
import { readFileSync } from 'node:fs'

const fail = (msg: string) => {
  console.error(`Déploiement refusé : ${msg}`)
  process.exit(1)
}
if (readFileSync('dist/la_popote/index.js', 'utf8').includes('DEV_USER_EMAIL')) fail('contournement local présent dans le bundle.')
const cfg = JSON.parse(readFileSync('dist/la_popote/wrangler.json', 'utf8')) as {
  routes?: { pattern: string }[]
  vars?: Record<string, string>
}
if (!cfg.routes?.length) fail('PROD_DOMAIN manquant (créer .env.production depuis .env.production.example).')
if (!cfg.vars?.ACCESS_TEAM_DOMAIN?.endsWith('.cloudflareaccess.com')) fail('ACCESS_TEAM_DOMAIN manquant ou invalide dans .env.production.')
if (!cfg.vars?.ACCESS_AUD) fail('ACCESS_AUD manquant dans .env.production.')
console.log(`OK : ${cfg.routes!.map((r) => r.pattern).join(', ')}`)
