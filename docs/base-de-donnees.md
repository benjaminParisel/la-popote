# Base de données : initialisation et mises à jour

La Popote utilise **Turso** (SQLite distant, libSQL) via **Drizzle**. Le schéma est décrit dans
`src/worker/schema.ts`. Chaque évolution produit une **migration SQL** versionnée dans `drizzle/`
(`0000_init.sql`, `0001_…`, …). Drizzle note les migrations appliquées dans la table `__drizzle_migrations`
de chaque base : `npm run db:migrate` n'applique que celles qui manquent.

Il y a deux bases :

| Base | Où | Sert à |
| --- | --- | --- |
| locale | `local.db`, servie par `npm run db:dev` sur http://127.0.0.1:8080 | développement |
| production | Turso, base `popote` | l'application en ligne |

Sans `DB_URL`, toutes les commandes visent la base **locale**. Pour viser la production, il faut exporter
`DB_URL` et `DB_TOKEN` explicitement.

> ⚠️ Toute commande sur la base de production se fait avec l'accord explicite du propriétaire.

## 1. Préparer l'accès à la production (à chaque session)

```bash
nvm use
turso auth login                                         # une fois par machine (navigateur)
export DB_URL="$(turso db show popote --url)"            # libsql://popote-<compte>.turso.io
export DB_TOKEN="$(turso db tokens create popote --expiration 1d)"   # jeton temporaire
```

Après les opérations : `unset DB_URL DB_TOKEN` pour que les commandes suivantes reviennent sur la base locale.

## 2. Initialiser une base de production neuve (une seule fois)

```bash
turso db create popote
# puis l'étape 1 (DB_URL / DB_TOKEN)
npm run db:migrate                                   # crée toutes les tables (toutes les migrations)
npm run db:init                                      # catégories, critères et étiquettes par défaut (sans effet si déjà présents)
IMPORT_EMAIL=ton@email npm run db:import             # idées de départ (scripts/ideas.ts), sans doublon
unset DB_URL DB_TOKEN
```

Puis enregistrer l'accès dans le Worker (secrets, jamais dans le dépôt) :

```bash
turso db show popote --url | tr -d '\n' | npx wrangler secret put TURSO_DATABASE_URL
turso db tokens create popote | tr -d '\n' | npx wrangler secret put TURSO_AUTH_TOKEN
```

`npm run db:seed` (données d'exemple) refuse toute base distante : il n'est fait que pour la base locale.

## 3. Faire évoluer le schéma (développement, branche `dev`)

1. Modifier `src/worker/schema.ts`.
2. Générer la migration : `npx drizzle-kit generate --name <nom_court>` (ou `npm run db:generate`).
   Relire le fichier SQL produit dans `drizzle/`.
3. Si des données existantes doivent être complétées (valeurs par défaut, reprise de l'existant), ajouter les
   `UPDATE` **à la fin du même fichier**, séparés par `--> statement-breakpoint`
   (exemple : `drizzle/0001_categorie_emoji.sql`).
4. Appliquer en local : `npm run db:migrate` (base locale lancée par `npm run db:dev`).
5. `npm test` (les tests appliquent toutes les migrations sur une base en mémoire) et `npm run typecheck`.
6. Commiter **ensemble** : le schéma, le fichier SQL, `drizzle/meta/*`, et le code qui l'utilise.

Privilégier les migrations **additives** (nouvelle colonne avec une valeur par défaut, nouvelle table) :
l'application déjà en ligne continue alors de fonctionner pendant la mise à jour.

## 4. Mettre en production une version qui contient une migration

Le déploiement automatique (push sur `main`) **ne migre pas la base**. Ordre impératif :

```bash
# 1. Voir ce qui part en production
git fetch origin
git diff --name-only origin/main dev -- drizzle        # nouvelles migrations ? (vide = rien à faire)

# 2. (recommandé) Sauvegarde de la base de production
turso db shell popote .dump > ~/popote-$(date +%F).sql  # hors du dépôt : contient des données privées

# 3. Appliquer les migrations à la production (étape 1 pour DB_URL / DB_TOKEN)
npm run db:migrate
turso db shell popote "select id, hash, created_at from __drizzle_migrations"   # contrôle
unset DB_URL DB_TOKEN

# 4. Seulement ensuite : publier le code
git switch main && git merge --ff-only dev && git push origin main && git switch dev
```

Si le code part avant la migration, l'application en ligne échoue sur les requêtes qui utilisent la nouvelle
colonne. Dans ce cas : appliquer la migration au plus vite (étape 3), sans rien changer d'autre.

## 5. Vérifier où en est une base

```bash
# production (après l'étape 1)
turso db shell popote "select count(*) from __drizzle_migrations"
ls drizzle/*.sql | wc -l        # doit être égal au nombre ci-dessus une fois la production à jour
```

## 6. Revenir en arrière

Drizzle ne génère pas de migration inverse. Pour annuler :

- **une migration additive** : la laisser en place (la colonne inutilisée ne gêne pas) et corriger le code ;
- **une erreur de données** : restaurer la sauvegarde de l'étape 4.2, ou recréer une base à partir d'un instant
  passé avec la restauration à un instant donné de Turso (`turso db create <nouvelle> --from-db popote --timestamp <date>`,
  voir la documentation Turso), puis pointer le secret `TURSO_DATABASE_URL` vers elle.
