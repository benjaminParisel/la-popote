# La Popote

PWA privée pour noter des idées de recettes, les retrouver par critères et planifier les repas de la semaine.
Spécification : `docs/Spécification fonctionnelle – Application d'idées de recettes.md` · plan et arbitrages : `docs/plan.md` · maquettes : `docs/maquettes/`.

**Stack** : un seul Worker Cloudflare (static assets + API Hono sous `/api`), React + Vite + Tailwind, Turso (libSQL) via Drizzle, Cloudflare Access pour l'authentification, vite-plugin-pwa, Vitest.

```
src/
  app/      interface React (écrans, composants, store)
  worker/   Worker : API Hono, auth Access, schéma Drizzle, purge planifiée
  shared/   code commun testé (normalisation, filtres, dates, partage)
scripts/    seed local, initialisation des critères par défaut
drizzle/    migrations SQL versionnées
```

---

## 1. Installation

Prérequis :

- **Node 22.19 ou plus** (Wrangler, Hono et Vitest l'exigent). Un `.nvmrc` est fourni : `nvm use`.
- **Turso CLI** : https://docs.turso.tech/cli/installation
- **cloudflared**, seulement pour `npm run dev:tunnel` : https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/

```bash
nvm use
npm install
cp .dev.vars.example .dev.vars   # secrets locaux, jamais versionnés
```

## 2. Développement local

Trois terminaux :

```bash
npm run db:dev        # 1. base libSQL locale (turso dev --db-file local.db) sur http://127.0.0.1:8080
npm run db:migrate    # 2. une fois : applique les migrations (puis à chaque nouvelle migration)
npm run db:seed       #    une fois : critères par défaut + ~20 idées + quelques repas (EFFACE la base locale)
npm run dev           # 3. interface + API dans le moteur local de Workers, rechargement à chaud
```

Ouvrir http://localhost:5173 (en vue mobile, idéalement).

- En local, **pas de Cloudflare Access** : l'utilisateur est simulé par `DEV_USER_EMAIL` (`.dev.vars`).
  Ce contournement n'existe que sous `vite dev` (`import.meta.env.DEV`) : il est retiré du bundle de production, et `npm run deploy` refuse de déployer s'il y est (`npm run check:bundle`).
- Purge de la corbeille (Cron Trigger) à la demande : `curl http://localhost:5173/cdn-cgi/handler/scheduled`
- Tests et types : `npm test` · `npm run typecheck`
- Modifier le schéma : éditer `src/worker/schema.ts`, puis `npm run db:generate` (crée une migration dans `drizzle/`) et `npm run db:migrate`.

### Tester sur un téléphone (installation PWA, partage Android)

L'installation et le partage exigent HTTPS :

```bash
npm run dev            # dans un terminal
npm run dev:tunnel     # dans un autre : affiche une adresse https://….trycloudflare.com
```

Ouvrir cette adresse sur le téléphone, « Ajouter à l'écran d'accueil », puis partager une page depuis Chrome ou Instagram vers « La Popote ».

> ⚠️ Le tunnel expose l'application **sans Access**, branchée sur la base locale, à quiconque connaît l'adresse aléatoire. Le couper (Ctrl+C) après les essais.

## 3. Bases Turso de production

> Procédure détaillée (initialisation, évolution du schéma, mise en production d'une migration, retour arrière) : [`docs/base-de-donnees.md`](docs/base-de-donnees.md).

Une seule base de production, « popote ». La base locale sert au développement.

```bash
turso auth login
turso db create popote
turso db show popote --url          # → libsql://popote-<compte>.turso.io
turso db tokens create popote       # → jeton (à garder secret)
```

Appliquer les migrations puis créer les critères par défaut sur la production (à faire une fois, puis migrations à chaque évolution du schéma) :

```bash
export DB_URL="$(turso db show popote --url)" DB_TOKEN="$(turso db tokens create popote)"
npm run db:migrate     # drizzle-kit lit DB_URL / DB_TOKEN
npm run db:init        # critères et étiquettes par défaut (sans effet si déjà présents)
IMPORT_EMAIL=ton@email npm run db:import   # tes idées de départ (scripts/ideas.ts), « Ajouté par » toi ; sans doublon
unset DB_URL DB_TOKEN  # pour que les commandes suivantes reviennent sur la base locale
```

`npm run db:seed` refuse toute base distante.

## 4. Secrets et variables du Worker

Secrets (jamais dans le dépôt) :

```bash
npx wrangler login
npx wrangler secret put TURSO_DATABASE_URL   # libsql://popote-<compte>.turso.io
npx wrangler secret put TURSO_AUTH_TOKEN     # jeton créé ci-dessus
```

Configuration de production, dans `.env.production` : copie de `.env.production.example`, **jamais versionnée** (le dépôt est public). Elle est injectée dans la configuration du Worker au build :

```bash
cp .env.production.example .env.production   # puis remplir (après l'étape 5)
```

| Variable | Valeur |
| --- | --- |
| `PROD_DOMAIN` | domaine de production, par ex. `lapopote.example.com` |
| `ACCESS_TEAM_DOMAIN` | `<équipe>.cloudflareaccess.com` |
| `ACCESS_AUD` | « Application Audience (AUD) Tag » de l'application Access |

La zone du domaine `PROD_DOMAIN` doit être gérée par Cloudflare ; le domaine personnalisé (DNS + certificat) est créé au premier déploiement. L'adresse `*.workers.dev` est désactivée (`workers_dev: false`) pour que tout passe par Access.

## 5. Cloudflare Access, pas à pas

Tableau de bord Cloudflare → **Zero Trust** (créer l'organisation Zero Trust si demandé, offre Free suffisante).

1. **Nom d'équipe** : *Settings → Custom Pages* (ou *Settings → General*) → « Team domain » : `<équipe>.cloudflareaccess.com`. Le reporter dans `ACCESS_TEAM_DOMAIN`.
2. **Méthode de connexion par code e-mail** : *Settings → Authentication → Login methods → Add new → One-time PIN*. C'est la seule méthode utilisée (pas de Google en v1).
3. **Application** : *Access → Applications → Add an application* → **Public DNS** (anciennement « Self-hosted » ; pas « Workers », qui ne couvre que `*.workers.dev` et les URL de preview, désactivées ici).
   - *Application name* : La Popote
   - *Session Duration* : **1 month** (le maximum, pour ne pas redemander le code à chaque ouverture de la PWA)
   - *Public hostname* : le domaine choisi pour `PROD_DOMAIN`, chemin vide (= tout le domaine, API comprise)
   - *Identity providers* : décocher « Accept all available identity providers », ne garder que **One-time PIN** ; activer **Instant Auth** pour aller directement à la saisie de l'e-mail.
4. **Règle (policy)** : *Add a policy*
   - *Policy name* : Proches · *Action* : **Allow**
   - *Include* → *Selector* **Emails** → la liste des adresses autorisées (une par ligne).
   - Durée de session de la règle : laisser « Same as application session timeout ».
5. Enregistrer, puis ouvrir l'application dans la liste : *Overview* → copier **Application Audience (AUD) Tag** dans `ACCESS_AUD` (`.env.production`).
6. **Ajouter un proche** : ajouter son e-mail dans la règle « Proches » et lui envoyer l'URL. Rien à faire dans l'application ; son compte (prénom vide, modifiable dans Réglages) est créé à sa première visite.

Le Worker vérifie le jeton `Cf-Access-Jwt-Assertion` sur chaque appel `/api` (signature avec les clés publiques de l'équipe, audience, émetteur, expiration) : l'API n'est pas contournable même si une requête arrivait sans passer par Access.

**Manifeste et icônes sur Android** : le manifeste est déclaré avec `crossorigin="use-credentials"` pour qu'Android envoie le cookie Access. Si l'installation échoue malgré tout sur un vrai téléphone (icône générique, « Ajouter à l'écran d'accueil » au lieu d'« Installer »), ajouter une seconde application Access *Public DNS* sur les chemins `<PROD_DOMAIN>/manifest.webmanifest`, `/pwa-*`, `/maskable-icon-512x512.png`, `/apple-touch-icon-180x180.png`, `/favicon.*` avec une règle **Bypass** / *Everyone* (ces fichiers ne contiennent aucune donnée).

**Session expirée** : quand Access redirige un appel d'API vers sa page de connexion, l'application recharge la page entière pour afficher la connexion.

## 6. Déploiement

```bash
npm run deploy     # build + vérifications (contournement local absent, .env.production complet) + wrangler deploy
```

- Avant le premier déploiement : étapes 3, 4 et 5 terminées.
- À chaque évolution du schéma : appliquer la migration à la production (étape 3, `npm run db:migrate` avec `DB_URL`/`DB_TOKEN`) **avant** `npm run deploy`.
- La corbeille est purgée chaque nuit (Cron Trigger `17 3 * * *`, UTC) : les idées supprimées depuis plus de 30 jours sont effacées ; les repas qui les utilisaient gardent leur nom en texte libre.
- Il n'y a pas de pré-production.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Interface + API en local (http://localhost:5173) |
| `npm run db:dev` | Base libSQL locale (`local.db`) |
| `npm run db:migrate` | Applique les migrations (locale par défaut, prod avec `DB_URL`/`DB_TOKEN`) |
| `npm run db:generate` | Génère une migration après modification du schéma |
| `npm run db:seed` | Remplit la base **locale** avec des données d'exemple (efface tout) |
| `npm run db:init` | Crée les critères par défaut si la base n'en a pas (`DB_URL` obligatoire) |
| `npm run db:import` | Importe les idées de `scripts/ideas.ts` sans doublon (`DB_URL` et `IMPORT_EMAIL` obligatoires) |
| `npm run dev:tunnel` | Tunnel HTTPS temporaire vers le serveur local |
| `npm test` / `npm run typecheck` | Tests Vitest / contrôle de types |
| `npm run icons` | Régénère les icônes PWA depuis `public/favicon.svg` |
| `npm run deploy` | Déploie en production |
