# La Popote : plan de réalisation

## Contexte

Le dépôt est vide (aucun commit), seul `docs/` existe. La PWA privée « La Popote » est à construire de zéro à partir de la spec (`docs/Spécification fonctionnelle…md`, elle fait foi) et des maquettes.

**Écart avec le brief** : `docs/` ne contient **ni PNG ni SVG**. Il n'y a que la spec et un HTML groupé (`Idées recettes – pistes de design.html`). Je l'ai décompressé et rendu avec Chrome headless. Il contient 5 planches et 13 écrans :
- 4 palettes ;
- écrans principaux 1 à 4 (accueil, nouvelle idée, filtres, au hasard) ;
- écrans secondaires 5 à 9 (détail, critères et étiquettes, confirmation de suppression, corbeille, réglages) ;
- planning 10 à 13 (semaine, remplir avec une idée, remplir en texte libre, nommer un jour) ;
- icône.

Le SVG 512×512 de l'icône était intégré dans la planche « Icône ». Je l'ai extrait (pour l'instant dans `/tmp/popote-x`, hors du dépôt). Le mode plan m'interdit d'écrire dans le projet : tout est rapatrié à l'étape 0.

## Choix techniques (dans le cadre de la stack imposée)

- **Pas de « dev mode » possible en prod** : le contournement d'Access est écrit `if (import.meta.env.DEV && env.DEV_USER_EMAIL)`. Le build de production (`vite build`) remplace `DEV` par `false` et retire ce code du bundle. Le contournement n'existe donc pas dans le Worker déployé, quelle que soit la configuration. Un test vérifie que le bundle construit ne contient pas `DEV_USER_EMAIL`.
- **JWT Access** : vérification avec `jose`, via `createRemoteJWKSet(https://<team>.cloudflareaccess.com/cdn-cgi/access/certs)`, en contrôlant l'audience (`ACCESS_AUD`) et l'émetteur. L'e-mail est lu **dans le JWT vérifié**, pas dans l'en-tête `Cf-Access-Authenticated-User-Email`, qu'un client pourrait forger. L'utilisateur est créé à la volée (`INSERT … ON CONFLICT DO NOTHING`).
- **Données** : volume faible, donc `GET /api/ideas` renvoie toutes les idées actives avec les identifiants de leurs critères et étiquettes. Recherche, filtres et tirage au sort se font côté client, dans des fonctions pures partagées et testées (`src/shared/`). La version normalisée (nom, note, étiquettes) est stockée en base pour l'unicité des étiquettes et la détection de doublons, et la même fonction `normalize()` sert au client.
- **Pas de lib d'état ni de requêtes** : un petit store React (context + `fetch`). Routage : `wouter` (environ 2 ko). Les panneaux poussent une entrée d'historique, si bien que le bouton retour d'Android les ferme.
- **Glisser-déposer** : `@dnd-kit/sortable`. Écrire soi-même le glisser-déposer tactile serait fragile.
- **Tailwind v4** via `@tailwindcss/vite`, avec les couleurs Moutarde dans `@theme`. Polices chargées depuis Google Fonts (comme le demande la spec).
- **Icônes** : `@vite-pwa/assets-generator` à partir du SVG (64, 192, 512, maskable 512, apple-touch, favicon), via `npm run icons`. Les fichiers générés sont versionnés.
- **Tests de l'API** : Vitest sous Node, `app.request()` de Hono sur une base libSQL en mémoire (`@libsql/client`), avec un JWKS factice généré par `jose`. Pas de `vitest-pool-workers` (plus lourd, sans gain ici).
- **Domaine** : `PROD_DOMAIN`, `ACCESS_TEAM_DOMAIN` et `ACCESS_AUD` sont lus dans `.env.production` (non versionné) et injectés dans la config du Worker au build. Les secrets Wrangler sont `TURSO_DATABASE_URL` et `TURSO_AUTH_TOKEN`.

## Arborescence

```
la-popote/
├─ docs/                      spec, maquettes PNG extraites, La-Popote-icone.svg
├─ public/                    icônes générées (pwa-192/512, maskable, favicon, apple-touch)
├─ drizzle/                   migrations SQL générées par drizzle-kit
├─ scripts/seed.ts            critères et étiquettes par défaut, environ 20 idées, quelques repas
├─ src/
│  ├─ shared/                 normalize.ts, filter.ts (recherche, filtres OU/ET, tirage), dates.ts (semaines), types.ts, *.test.ts
│  ├─ worker/
│  │  ├─ index.ts             Hono app + export scheduled (purge)
│  │  ├─ auth.ts              middleware Access / dev
│  │  ├─ db.ts, schema.ts     client libSQL web + schéma Drizzle
│  │  ├─ routes/              ideas.ts, catalog.ts (catégories/critères/étiquettes), planning.ts, me.ts
│  │  ├─ purge.ts
│  │  └─ *.test.ts
│  └─ app/
│     ├─ main.tsx, App.tsx, api.ts (fetch + rechargement si session expirée), store.tsx, index.css
│     ├─ screens/             Home, IdeaForm, IdeaDetail, Random, Catalog, Trash, Settings, Planning
│     └─ components/          Sheet, Pill, Toast, ConfirmDialog, TagInput, FilterPanel, MealSheet, SlotPicker, TabBar
├─ index.html                 <link rel="manifest" crossorigin="use-credentials">
├─ vite.config.ts             react, tailwind, cloudflare, VitePWA (manifestFilename + share_target)
├─ wrangler.jsonc             assets SPA, cron quotidien, vars, route domaine perso
├─ drizzle.config.ts, tsconfig*.json, vitest config dans vite.config
├─ .dev.vars.example, .gitignore (.dev.vars, local.db*, node_modules, dist)
└─ README.md
```

## Schéma de base (SQLite/Turso, Drizzle)

Dates en entier (ms epoch). Dates de planning en texte `YYYY-MM-DD` (date locale, sans fuseau).

| Table | Colonnes | Contraintes |
|---|---|---|
| `users` | id, email, first_name?, created_at | email UNIQUE |
| `categories` | id, name, name_norm, position, is_draw (0/1) | name_norm UNIQUE ; index unique partiel `WHERE is_draw = 1` (une seule catégorie du tirage) |
| `criteria` | id, category_id → categories, name, name_norm, position | UNIQUE(category_id, name_norm) |
| `tags` | id, name (≤ 40), name_norm, created_at | name_norm UNIQUE |
| `ideas` | id, name (≤ 120), name_norm, origin?, note?, note_norm?, created_by → users, created_at, updated_at, deleted_at?, deleted_by? → users | index (deleted_at) |
| `idea_criteria` | idea_id, criterion_id | PK des deux, ON DELETE CASCADE |
| `idea_tags` | idea_id, tag_id | PK des deux, ON DELETE CASCADE |
| `meals` | id, date, slot ('midi'/'soir'), idea_id? → ideas, free_text?, label?, created_by, created_at, updated_at | UNIQUE(date, slot) ; CHECK slot ; CHECK NOT(idea_id AND free_text) ; CHECK au moins un des trois champs renseigné |
| `day_labels` | date (PK), label | |

- `deleted_by` n'est pas dans la spec, mais la maquette de la corbeille affiche « Supprimée par Marc ».
- **Purge (cron quotidien)** : un seul `batch` fait trois choses. (1) `UPDATE meals SET free_text = ideas.name, idea_id = NULL` pour les repas qui référencent une idée supprimée depuis plus de 30 jours. (2) Suppression de ses liens. (3) Suppression de l'idée. Les suppressions sont explicites, sans dépendre de `PRAGMA foreign_keys`.
- **Échange de deux repas** : sous la contrainte d'unicité, l'échange passe par une case temporaire, dans un seul batch transactionnel.

## API (`/api`, JSON, toutes protégées)

- `GET/PATCH /me`
- `GET /ideas`, `POST /ideas` (crée les étiquettes nouvelles à la volée), `PATCH /ideas/:id`, `DELETE /ideas/:id` (corbeille), `POST /ideas/:id/restore`, `GET /trash`
- `GET /catalog` (catégories, critères et étiquettes avec nombre d'idées)
- Catégories et critères : `POST`, `PATCH` (renommer, rendre « catégorie du tirage »), `DELETE`, `PUT …/order`
- Étiquettes : `PATCH /tags/:id` (renommer ; `?merge=1` si le nom existe déjà, sinon erreur 409 avec l'étiquette cible), `DELETE /tags/:id`
- `GET /meals?from&to` (avec les libellés de jours), `PUT/DELETE /meals/:date/:slot`, `POST /meals/move {from, to}` (échange si la case cible est occupée), `PUT/DELETE /days/:date`

**Client** : si une réponse est redirigée (`res.redirected` ou `opaqueredirect`), n'est pas en `application/json`, ou si `fetch` lève une erreur, alors `location.reload()`. Une erreur réseau ponctuelle déclenche donc aussi un rechargement, ce que demande le brief.

## Étapes (un commit par étape, avec tests, `tsc` et instructions de vérification)

0. **Documents dans le projet** (première action après validation, commit séparé) :
   - ce plan, mis à jour avec tes arbitrages, dans `docs/plan.md` ;
   - les 5 planches en PNG dans `docs/maquettes/` (`01-palettes.png`, `02-ecrans-principaux.png`, `03-ecrans-secondaires.png`, `04-icone.png`, `05-planning.png`) ;
   - le SVG extrait dans `docs/La-Popote-icone.svg`.

   Ainsi, tout le dossier de référence est versionné et lisible sans le HTML groupé.
1. **Squelette** : Vite, React, TS strict, Tailwind, plugin Cloudflare, Hono `/api/health`, Drizzle et drizzle-kit, scripts `dev`, `db:dev`, `db:generate`, `db:migrate`, `db:seed`, `dev:tunnel`, `deploy`, `test`, `typecheck`. Schéma complet, première migration, seed, `.dev.vars.example`.
2. **API et auth** : middleware Access (JWT et utilisateur auto) et dev, toutes les routes, purge et cron. Tests : auth (jeton valide, invalide, mauvaise audience, absent), filtres, doublons, purge (recopie du nom), unicité des repas, échange, fusion d'étiquettes.
3. **Liste, recherche et filtres** : accueil, panneau de filtres en panneau du bas, pastilles actives, compteur, état conservé pendant la session.
4. **Ajout, modification, détail, doublons, corbeille, annulation** par toast.
5. **Critères et étiquettes** : renommage, ordre (glisser-déposer), fusion, suppressions confirmées avec comptes, choix de la catégorie du tirage. Réglages (prénom).
6. **Au hasard**.
7. **Planning** : semaine, balayage, Aujourd'hui, panneau Idée / Texte libre, libellé, actions sur une case, déplacement et échange, nom du jour, « Planifier » depuis le détail et depuis Au hasard, idée supprimée barrée.
8. **PWA** : manifeste (`standalone`, couleurs), icônes, service worker minimal sans précache hors ligne, `share_target` GET `/ajouter?title&text&url`.
9. **README** : installation, local, bases Turso, secrets, pas-à-pas Access, déploiement, avec la migration de prod en commande séparée (je ne l'exécute pas).

## Points ambigus ou contradictoires, avec ma proposition par défaut

**Arbitrages (21/12/2026) :**
1. **Recherche** : nom + note uniquement, comme la spec. La normalisation des étiquettes sert à l'unicité et à l'autocomplétion.
2. **« Planifier »** : sur le détail, trois boutons en bas (Supprimer · Planifier · Modifier). Sur Au hasard, bouton secondaire « Planifier » entre « Une autre ! » et « Voir l'idée ».
3. **Suppression de la catégorie du tirage** : autorisée. « Au hasard » n'affiche alors que « Tous » jusqu'au choix d'une autre catégorie.
4. **Barre d'onglets sur l'accueil** (sans réponse, proposition retenue) : barre en bas, « Au hasard » et « + » flottants juste au-dessus.
5. **« Connectée avec »** (sans réponse, proposition retenue) : « Adresse de connexion ».
6. **Domaine** : fixé par le propriétaire, conservé hors dépôt (`PROD_DOMAIN` dans `.env.production`).

**Choix par défaut que j'appliquerai sauf avis contraire :**
7. Le panneau de filtres travaille sur un brouillon, avec un compteur en direct « Voir N idées » (maquette) pour appliquer et « Effacer ». Le libellé « Appliquer » de la spec est remplacé par celui de la maquette.
8. Les pastilles de filtres actifs incluent les étiquettes (`#soir ×`, bord pointillé).
9. Au hasard : avec 5 types (Apéro…Goûter), le sélecteur segmenté défile horizontalement. « Ce soir, pourquoi pas… » devient « Ce midi… » avant 15 h.
10. Suppression d'une idée : directe avec toast « Annuler » si elle n'est pas planifiée dans le futur. Sinon, confirmation qui liste les repas à venir (« Prévue jeudi soir »), puis toast.
11. « Prochaine case vide à partir d'aujourd'hui » : le midi du jour est sauté après 14 h.
12. Actions d'une case remplie (voir l'idée, modifier, déplacer, vider) et choix de la case cible pour un déplacement ou un « Planifier » : il n'y a pas de maquette. Je ferai un panneau du bas dans le même style, avec `<input type="date">` natif et un sélecteur Midi/Soir.
13. Unicité des noms de catégories et de critères : comme pour les étiquettes, insensible aux majuscules et aux accents.
14. Le prénom reste vide à la création ; l'affichage se rabat sur la partie de l'e-mail avant le « @ ».
15. Menu ☰ de l'accueil : Critères et étiquettes, Corbeille, Réglages.
16. Partage Android : beaucoup d'applis mettent l'URL dans `text` et pas dans `url`. Origine reçoit `url`, sinon la première URL trouvée dans `text`. Nom reçoit `title`, sinon le reste de `text`.
17. Le tunnel `dev:tunnel` expose l'app **sans Access** à quiconque a l'URL aléatoire. Ce risque est acceptable pour quelques minutes de test et sera documenté.

**Environnement constaté :**
- Node 20.20 : si la version de Wrangler exige Node 22, je te le signalerai.
- `cloudflared` n'est pas installé (nécessaire seulement pour `dev:tunnel`).
- `turso` est présent.

## Vérification

- À chaque étape : `npm test` et `npm run typecheck`.
- Manuellement : `npm run db:dev`, puis `npm run db:migrate && npm run db:seed`, puis `npm run dev`, et vérification sur http://localhost:5173 avec un affichage mobile.
- Purge locale : `curl "http://localhost:5173/cdn-cgi/handler/scheduled"`.
- PWA et partage : `npm run dev:tunnel` sur un téléphone.
- Jamais de `deploy` ni de migration de prod sans ton accord.

## Décisions prises pendant la réalisation

- **Node 24** (`.nvmrc`) : Wrangler 4, Hono 5 et Vitest 5 exigent Node ≥ 22.
- **Plugin Cloudflare pour Vite épinglé en v1** : la v2 (déc. 2026) ne lit plus `wrangler.jsonc` et déploie avec un autre outil (`cf`) ; la v1 reste maintenue et colle à la stack imposée (Wrangler).
- **Anti-CSRF** : l'API exige l'en-tête `X-Popote: 1` sur toute écriture et un corps `application/json`.
- **Planning, concurrence** : chaque écriture d'une case envoie l'état attendu (`expectedUpdatedAt`) ; si quelqu'un l'a modifiée entre-temps, l'API répond 409 et l'interface recharge la semaine au lieu d'écraser.
- **Fraîcheur** : idées, catalogue et planning sont rechargés quand l'application revient au premier plan.
- **`npm run db:init`** : critères par défaut sur une base vide (utilisable en production), distinct du seed local.
- **`workers_dev: false`** : seul le domaine protégé par Access est exposé.
- **Planning** : « par Prénom » affiché sous le repas ; remplacer/échanger se confirment dans le panneau (encart « Déjà prévu ») plutôt que par une boîte superposée ; « Annuler » après « Vider » restaure la case seulement si personne ne l'a remplie entre-temps.
- **Critères** : une poignée de déplacement sur les en-têtes de catégorie (absente de la maquette) pour pouvoir les réordonner.
- **Critères et étiquettes par défaut définitifs** (21/12/2026, remplacent la liste provisoire de la spec), dans `scripts/defaults.ts` : Type de plat (Apéro, Entrée, Plat, Dessert — catégorie du tirage), Appareil (Four, Air Fryer, Cookomix, Plaque, Barbecue), Temps (Rapide (-15 min), Moyen, Long (+30 min)), Régime (Végétarien, Sans gluten, Léger, Lourd), Saison (Printemps, Été, Hiver, Automne) ; étiquettes : Soir, Entre amis, Fête, à tester.
- **Au hasard** (demande du 21/12/2026, écart avec la spec) : plus de choix « Tous » ; type présélectionné = le seul type filtré dans la liste, sinon « Plat », sinon le premier type.
- **Filtres rapides** (demande du 21/12/2026) : pastilles « Plat » et « Rapide » à côté de « Filtres », un appui active le filtre (critères trouvés par le début de leur nom, sans casse ni accents).
- **Dépôt public** : aucun domaine réel ni identifiant Cloudflare dans les fichiers versionnés ; ils vivent dans `.env.production` (voir `.env.production.example`), et `npm run deploy` refuse de partir s'ils manquent.
