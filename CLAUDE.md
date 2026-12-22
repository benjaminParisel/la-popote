# La Popote : consignes pour les agents

PWA privée d'idées de recettes et de planning des repas. Spécification : `docs/` (elle fait foi), guide complet : `README.md`.
Langue du projet : **français** (interface, commentaires, commits).

## Règles impératives

- **Aide interne à jour.** L'écran Aide (`src/app/screens/Help.tsx`, menu ☰ → Aide) explique chaque parcours utilisateur.
  Tout changement qui ajoute, modifie ou supprime une fonctionnalité visible (écran, bouton, réglage, comportement)
  **doit mettre à jour la section d'aide concernée dans le même commit** (ou en ajouter une). Le texte de l'aide doit
  toujours décrire le comportement réel de l'application.
- Poser la question à l'utilisateur plutôt qu'inventer quand la spec ne tranche pas.
- Ne jamais déployer, ni toucher à la base Turso de production, sans l'accord explicite de l'utilisateur (à chaque fois).
- Aucun secret dans le dépôt (il est public) : ni jeton, ni domaine de production, ni adresse e-mail réelle.
  La configuration de production vit dans `.env.production`, non versionné.
- Respecter les maquettes (`docs/maquettes/`) : palette Moutarde, arrondis, zones tactiles de 44 px minimum.

## Branches et mise en production

- On travaille et on pousse sur **`dev`**. `main` = production : chaque push sur `main` déploie automatiquement
  (Cloudflare Workers Builds). On n'intègre `dev` dans `main` (`git merge --ff-only dev`) que sur demande de l'utilisateur.
- Le déploiement automatique **ne migre pas la base** : une nouvelle migration (`drizzle/`) doit être appliquée à la
  production (`DB_URL`/`DB_TOKEN` + `npm run db:migrate`, avec accord) **avant** le push sur `main`.
  Procédure complète : `docs/base-de-donnees.md`.
- `ACCESS_TEAM_DOMAIN` et `ACCESS_AUD` sont des *secrets* du Worker : ne pas les recréer en variables simples
  (un build les effacerait et l'application afficherait « Connexion impossible »).

## Environnement

- Node 24 (`.nvmrc`) : `source ~/.nvm/nvm.sh && nvm use` avant toute commande npm.
- Local : `npm run db:dev` (base libSQL sur :8080), `npm run db:migrate`, `npm run db:seed` (efface la base locale), `npm run dev` (:5173).
- À la fin de chaque étape : `npm test` et `npm run typecheck`, puis un commit.
- Pas de Prettier configuré : ne pas reformater les fichiers (style : sans point-virgule, apostrophes simples).

## Repères de code

- `src/app/` interface React (écrans, composants, store) · `src/worker/` API Hono, auth Access, schéma Drizzle ·
  `src/shared/` logique pure testée (filtres, tirage, normalisation, dates, partage).
- Les noms de critères et d'étiquettes peuvent contenir des emoji (« 🍝 Plat ») : pour reconnaître un nom précis,
  comparer avec `bare()` (`src/shared/normalize.ts`), jamais avec `normalize()` seul.
- Dans un `<form>`, tout `<button>` qui n'envoie pas le formulaire doit avoir `type="button"`.
