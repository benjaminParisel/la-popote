# Spécification fonctionnelle – Application d’idées de recettes

20 déc. 2026 · @Benjamin Parisel

## Objectif et périmètre

L’application sert à noter des **idées de recettes** (uniquement le nom, pas la recette) et à les retrouver vite grâce à des critères et une recherche par nom. Elle répond à la question « qu’est-ce qu’on mange ? » pour un petit cercle de proches. L’application s’appelle « La Popote » (nom affiché sous l’icône et en titre de l’écran d’accueil).

- **Forme** : une application web progressive (PWA), installée sur l’écran d’accueil Android et ouverte en plein écran.
- **Langue** : français uniquement.
- **Liste commune** : une seule liste d’idées, partagée par tous les utilisateurs.
- **Usage principal** : sur téléphone (mobile first). L’affichage sur ordinateur doit rester utilisable.

## Utilisateurs, accès et authentification

L’accès est réservé à une liste d’adresses e-mail autorisées, gérée par le propriétaire dans **Cloudflare Access** (Zero Trust). L’application elle-même ne gère ni comptes ni mots de passe.

- **Connexion** : à la première visite, Cloudflare Access demande l’adresse e-mail et envoie un code à usage unique (méthode « One-time PIN »).
- **Durée de session** : longue, 1 mois proposé, pour ne pas redemander le code à chaque ouverture de la PWA (1 mois est le maximum permis par Access). Seule la connexion par code e-mail est utilisée en version 1, pas de connexion Google. Quand la session a expiré, les appels à l’API sont redirigés vers la page de connexion d’Access : l’application doit détecter ce cas (redirection, réponse non JSON ou erreur réseau) et recharger la page entière pour afficher la connexion, au lieu de rester sur une page blanche.
- **Identité** : l’application lit l’e-mail de l’utilisateur connecté depuis l’en-tête fourni par Cloudflare Access (`Cf-Access-Authenticated-User-Email`). Le serveur valide aussi le jeton JWT d’Access (`Cf-Access-Jwt-Assertion`) pour ne pas pouvoir être contourné.
- **Nom affiché** : un prénom par utilisateur sert à l’affichage « Ajouté par … ». À défaut, on affiche la partie de l’e-mail avant le « @ ». Chaque utilisateur peut modifier son prénom dans les réglages.
- **Droits** : tous les utilisateurs ont les mêmes droits. Chacun peut ajouter, modifier et supprimer les idées, les catégories et les critères.
- **Ajouter un proche** : on ajoute son e-mail dans la politique Cloudflare Access, puis on lui envoie l’URL. Rien à faire dans l’application.

## Modèle de données fonctionnel

Cinq objets : l’idée, la catégorie, le critère, l’étiquette et l’utilisateur. Une idée peut avoir plusieurs critères, y compris plusieurs critères d’une même catégorie (par exemple « Four » et « Air fryer »), et plusieurs étiquettes.

**Différence entre critère et étiquette** : un critère est rangé dans une catégorie et sert aux filtres structurés (appareil, type de plat…). Une étiquette est libre, sans catégorie, créée à la volée en ajoutant une idée (« entre amis », « fêtes », « soir »…).

**Idée de recette**

| Champ | Obligatoire | Description |
| --- | --- | --- |
| Nom | Oui | Nom de la recette, 120 caractères max. |
| Critères | Non | Zéro, un ou plusieurs critères, dans une ou plusieurs catégories. |
| Étiquettes | Non | Zéro, une ou plusieurs étiquettes libres. |
| Origine | Non | Texte libre : URL, livre et page, emplacement d’un PDF… Toute URL qu’il contient est cliquable. |
| Note | Non | Texte libre multiligne (astuces, variantes, « doubler l’ail »). |
| Ajoutée par | Auto | Utilisateur qui a créé l’idée. |
| Date d’ajout | Auto | Sert au tri par défaut. |
| Date de modification | Auto | Mise à jour à chaque modification. |
| Supprimée le | Auto | Vide sauf si l’idée est dans la corbeille. |

**Catégorie de critères**

| Champ | Obligatoire | Description |
| --- | --- | --- |
| Nom | Oui | Unique, par exemple « Appareil », « Type de plat ». |
| Ordre | Auto | Ordre d’affichage, modifiable par glisser-déposer. |
| Catégorie du tirage | Non | Une seule catégorie a ce rôle : celle utilisée par « Au hasard » (par défaut « Type de plat »). |

**Critère**

| Champ | Obligatoire | Description |
| --- | --- | --- |
| Nom | Oui | Unique dans sa catégorie, par exemple « Air fryer ». |
| Catégorie | Oui | Un critère appartient à une seule catégorie. |
| Ordre | Auto | Ordre d’affichage dans la catégorie. |

**Étiquette**

| Champ | Obligatoire | Description |
| --- | --- | --- |
| Nom | Oui | Unique, 40 caractères max., par exemple « entre amis ». Comparaison sans tenir compte des majuscules ni des accents. |
| Date de création | Auto | Pour information. |

**Repas planifié** (une case du planning)

| Champ | Obligatoire | Description |
| --- | --- | --- |
| Date | Oui | Jour du repas. |
| Moment | Oui | « Midi » ou « Soir ». Une seule case par date et par moment (couple unique). |
| Idée | Non | Lien vers une idée de recette. |
| Texte libre | Non | À la place d’une idée : « Restes », « Resto », « Chez mamie »… Idée et texte libre s’excluent. |
| Libellé | Non | Nom du repas, pour se souvenir : « Avec Paul et Marie ». |
| Ajouté par | Auto | Utilisateur qui a rempli la case. |
| Dates de création et de modification | Auto | Pour information. |

Une case existe dès qu’elle a une idée, un texte libre ou un libellé : on peut nommer un repas avant de savoir ce qu’on mangera.

**Jour nommé**

| Champ | Obligatoire | Description |
| --- | --- | --- |
| Date | Oui | Unique. |
| Libellé | Oui | Nom du jour : « Anniversaire de Léa », « Week-end avec les cousins ». |

**Utilisateur**

| Champ | Obligatoire | Description |
| --- | --- | --- |
| E-mail | Oui | Fourni par Cloudflare Access, identifiant unique. |
| Prénom | Non | Nom affiché ; créé automatiquement à la première connexion. |

## Fonctionnalités détaillées

### Liste des idées

- Affiche toutes les idées hors corbeille, **les plus récemment ajoutées en premier**.
- Chaque ligne montre le nom, les critères sous forme de petites étiquettes et « Ajouté par Prénom ».
- Un appui sur une ligne ouvre le détail de l’idée.
- Un compteur indique le nombre d’idées affichées (« 42 idées »).

### Recherche par nom

- Champ de recherche toujours visible en haut de la liste.
- Résultats mis à jour pendant la frappe (avec un court délai, environ 200 ms).
- Insensible aux majuscules et aux accents : « creme brulee » trouve « Crème brûlée ».
- Recherche par morceau de mot : « poul » trouve « Poulet curry ».
- Porte sur le nom **et** sur la note.
- Se combine avec les filtres actifs.

### Filtres par critères

- Les critères sont présentés groupés par catégorie, dans l’ordre défini.
- Plusieurs critères de la **même catégorie** se combinent en **OU** : « Four » + « Air fryer » montre les idées faisables avec l’un ou l’autre.
- Des critères de **catégories différentes** se combinent en **ET** : « Air fryer » + « Plat » montre les plats faisables à l’air fryer.
- Les **étiquettes** forment un groupe de filtres à part, affiché après les catégories : plusieurs étiquettes se combinent en **OU**, et le groupe se combine en **ET** avec les critères.
- Les filtres actifs sont visibles en permanence au-dessus de la liste, avec un bouton « Effacer les filtres ».
- Les filtres et la recherche sont conservés tant que l’application reste ouverte.

### Ajouter une idée

- Bouton flottant « + » sur la liste.
- Formulaire : nom (obligatoire), critères (sélection multiple, groupés par catégorie), étiquettes, origine, note.
- **Saisie des étiquettes** : champ avec autocomplétion sur les étiquettes existantes. Si le texte tapé n’existe pas, l’option « Créer l’étiquette … » l’ajoute. Les étiquettes choisies s’affichent en pastilles, retirables d’un appui.
- **Détection de doublons** : pendant la saisie du nom, si une idée au nom proche existe (même nom normalisé, ou l’un contient l’autre), l’application affiche « Idée similaire déjà présente : Lasagnes bolo ». L’enregistrement reste possible.
- Après enregistrement, retour à la liste avec l’idée en tête.

### Ajouter depuis le partage Android

- L’application apparaît dans le menu « Partager » d’Android (Instagram, Chrome, TikTok, sites de recettes…).
- Le partage ouvre le formulaire d’ajout prérempli : l’URL partagée va dans **Origine**, et le titre partagé (s’il existe) va dans **Nom**, modifiable.
- Si l’utilisateur n’est pas connecté, Cloudflare Access demande la connexion puis le formulaire s’ouvre.

### Détail, modification et suppression d’une idée

- Le détail affiche le nom, les critères, l’origine (URL cliquable, ouverte dans le navigateur), la note, « Ajouté par Prénom le JJ/MM/AAAA ».
- Bouton « Modifier » : même formulaire que l’ajout.
- Bouton « Supprimer » : l’idée part dans la corbeille, avec un message « Idée supprimée – Annuler » pendant quelques secondes.

### Corbeille

- Liste des idées supprimées, avec la date de suppression et qui l’a supprimée.
- Action « Restaurer » sur chaque idée.
- Les idées sont définitivement effacées 30 jours après leur suppression.

### Au hasard

- Bouton « Au hasard » accessible depuis la liste.
- **Les filtres actifs de la liste s’appliquent au tirage** (critères et étiquettes) : avec le filtre « Air fryer » actif, seules les idées « Air fryer » peuvent sortir. La recherche par nom, elle, n’est pas prise en compte.
- L’écran rappelle les filtres appliqués sous le sélecteur (« Filtres appliqués : Air fryer »).
- L’utilisateur choisit un type (critère de la catégorie du tirage, par exemple Entrée, Plat ou Dessert), ou « Tous ». Ce choix remplace, pour le tirage, les filtres de cette catégorie. Si la liste filtre déjà sur un seul type, celui-ci est présélectionné ; sinon « Tous » est présélectionné.
- L’application tire **une** idée au hasard parmi les idées qui correspondent, et l’affiche en grand avec ses critères.
- Bouton « Une autre ! » pour retirer, en évitant de reproposer immédiatement la même idée.
- Bouton pour ouvrir le détail de l’idée tirée.
- Si aucune idée ne correspond : message « Aucune idée pour ce type avec ces filtres ».

### Planning des repas

Un planning commun à tous, organisé en semaines, avec une case Midi et une case Soir par jour. Chaque case contient un seul repas.

- **Vue semaine** : les jours du lundi au dimanche, empilés verticalement. Chaque jour montre sa date, son libellé s’il en a un, puis ses cases Midi et Soir.
- **Navigation** : boutons « Semaine précédente » et « Semaine suivante » (et balayage horizontal), bouton « Aujourd’hui » pour revenir à la semaine en cours. À l’ouverture, la vue affiche la semaine en cours et met en avant le jour même.
- **Remplir une case** : un appui sur une case vide ouvre un panneau avec deux onglets. « Idée » propose la recherche par nom et les filtres de la liste ; « Texte libre » propose un champ et des raccourcis (« Restes », « Resto »). Le panneau contient aussi le champ facultatif « Libellé du repas » (« Avec Paul et Marie »).
- **Case remplie** : affiche le nom de l’idée (ou le texte libre), son libellé, et « par Prénom ». Un appui ouvre les actions : voir l’idée, modifier, déplacer, vider la case.
- **Déplacer un repas** : choix d’un autre jour et moment. Si la case cible est occupée, l’application propose d’échanger les deux repas.
- **Nommer un jour** : un appui sur l’en-tête d’un jour permet d’ajouter, modifier ou effacer son libellé.
- **Planifier depuis une idée** : bouton « Planifier » sur le détail d’une idée et sur l’écran « Au hasard ». Il ouvre un choix du jour et du moment (par défaut, la prochaine case vide à partir d’aujourd’hui).
- **Historique** : les semaines passées restent consultables sans limite de durée.
- **Idée supprimée** : si une idée planifiée part à la corbeille, la case affiche son nom barré avec « (supprimée) ». Si l’idée est effacée définitivement, la case garde son nom en texte libre, pour ne pas perdre l’historique.
- **Suppression d’une idée planifiée** : la confirmation précise si l’idée apparaît dans des repas à venir (« Prévue jeudi soir »).

### Gestion des catégories et des critères

- Écran dédié, accessible depuis le menu.
- Créer, renommer, réordonner et supprimer les catégories et les critères.
- Les noms doivent être uniques (catégorie : globalement ; critère : dans sa catégorie).
- **Suppression d’un critère utilisé** : confirmation affichant le nombre d’idées concernées (« 15 idées utilisent Cookimix. Le supprimer quand même ? »), puis retrait du critère de ces idées. Les idées restent.
- **Suppression d’une catégorie** : même principe, avec la liste de ses critères et le nombre d’idées concernées.
- Choix de la catégorie utilisée par « Au hasard ».

### Gestion des étiquettes

- Sur le même écran que les critères, dans une section « Étiquettes ».
- Liste des étiquettes avec le nombre d’idées qui les utilisent.
- Renommer une étiquette (si le nouveau nom existe déjà, proposer de fusionner les deux).
- Supprimer une étiquette : confirmation avec le nombre d’idées concernées, puis retrait de ces idées.
- Une étiquette utilisée par aucune idée reste disponible jusqu’à sa suppression manuelle.

### Réglages

- Modifier son prénom affiché.
- Accès à la corbeille et à la gestion des critères.

## Écrans et navigation

La liste des idées est l’écran d’accueil ; tous les autres écrans s’ouvrent depuis elle et y ramènent. Les filtres s’ouvrent dans un panneau qui monte du bas de l’écran, pour rester utilisables d’une main.

| Écran | Accès | Contenu principal |
| --- | --- | --- |
| Liste des idées | Accueil | Recherche, filtres actifs, liste, bouton « + », bouton « Au hasard », menu |
| Panneau de filtres | Bouton « Filtres » de la liste | Critères groupés par catégorie, « Effacer », « Appliquer » |
| Ajout / modification | Bouton « + », « Modifier », partage Android | Nom, critères, origine, note, alerte doublon |
| Détail d’une idée | Appui sur une idée | Toutes les infos, « Modifier », « Supprimer » |
| Au hasard | Bouton « Au hasard » | Choix du type, idée tirée, « Une autre ! » |
| Gestion des critères | Menu | Catégories et critères, ajout, renommage, ordre, suppression |
| Corbeille | Menu | Idées supprimées, « Restaurer » |
| Réglages | Menu | Prénom affiché |

**Onglets** : une barre en bas de l’écran permet de passer de « Idées » (la liste) à « Planning ». Elle est visible sur ces deux écrans uniquement.

| Écran | Accès | Contenu principal |
| --- | --- | --- |
| Planning | Onglet « Planning » | Semaine, jours avec libellé, cases Midi et Soir, navigation entre semaines |
| Remplir un repas | Appui sur une case, ou « Planifier » | Onglets Idée / Texte libre, libellé du repas |
| Nommer un jour | Appui sur l’en-tête d’un jour | Champ libellé, « Effacer » |

**Principes d’interface**

- Pensée pour un écran de téléphone : zones tactiles d’au moins 44 px, actions principales en bas de l’écran.
- Thème clair uniquement (palette Moutarde), quel que soit le réglage du téléphone.
- Le bouton retour d’Android ferme le panneau ou l’écran ouvert et ramène à la liste.

### Identité visuelle : palette Moutarde

Palette retenue : « Moutarde », jaune franc sur fond crème. Maquettes de référence : `docs/maquettes/`.

| Rôle | Couleur | Usage |
| --- | --- | --- |
| Fond | #FFFBEC | Fond des écrans |
| Carte | #FFFFFF | Cartes d’idées, champs de saisie |
| Bordure | #EDE3BE | Contours des cartes et des champs |
| Texte | #221C05 | Texte principal, titres |
| Texte secondaire | #6B6142 | « Ajouté par », compteurs, étiquettes |
| Accent | #E8B523 | Bouton « + », boutons principaux, critères sélectionnés (texte #221C05 dessus) |
| Filtre actif | #F6E39A | Pastilles des filtres actifs (texte #4A3B00) |
| Pastille critère | #FBF3D3 | Critères affichés sur les cartes |

- **Polices** : Bricolage Grotesque (titres, 600–700) et Inter (texte, 400–600), via Google Fonts.
- **Formes** : cartes arrondies à 18 px, boutons et pastilles en forme de pilule.
- **Critères et étiquettes** : un critère est une pastille pleine ; une étiquette est une pastille à bord pointillé, préfixée par « # ».
- **Thème sombre** : aucun en version 1, l’application n’a qu’un thème clair.

**Icône** : une cocotte crème (#FFFBEC) cernée de brun foncé (#221C05), avec un filet de vapeur et les initiales « LP » gravées sur la cuve, sur fond moutarde plein (#E8B523). Le fichier SVG source (512 × 512) est fourni avec la spec. À décliner en PNG 192 et 512 px, plus une version « maskable » pour Android (le dessin tient dans la zone centrale de sécurité), et en favicon.

## Contraintes techniques

L’application tient dans un seul Worker Cloudflare (interface + API), avec Turso comme base de données. La stack recommandée est détaillée plus bas ; elle peut être ajustée à l’implémentation, mais doit rester légère.

- **Hébergement** : un Worker Cloudflare avec « static assets » (recommandation actuelle de Cloudflare pour les nouveaux projets, plutôt que Pages), servi sur le domaine de production (variable `PROD_DOMAIN`, hors dépôt).
- **Base de données** : Turso (libSQL), accédée uniquement côté serveur. L’URL et le jeton Turso sont des secrets Cloudflare, jamais envoyés au navigateur.
- **Migrations** : schéma versionné, avec un script de migration et un script d’initialisation des critères par défaut.
- **Recherche sans accents** : stocker une version normalisée du nom et de la note (minuscules, sans accents) pour la recherche et la détection de doublons.
- **Authentification** : Cloudflare Access sur tout le domaine de l’application. Le serveur vérifie le JWT d’Access à chaque requête API.
- **PWA** : manifeste web (nom, icônes, couleur, affichage `standalone`) et service worker minimal. Pas de mode hors connexion.
- **Piège à éviter** : Android peut télécharger le manifeste et les icônes sans les cookies de session, et Access les bloque alors. Prévoir `crossorigin="use-credentials"` sur le lien du manifeste, ou une règle Access « Bypass » limitée au manifeste et aux icônes. À tester sur un vrai téléphone.
- **Partage Android** : `share_target` dans le manifeste, en méthode GET vers la page d’ajout, pour éviter les soucis de redirection d’Access avec une requête POST.
- **Corbeille** : suppression logique (date « supprimée le »), et purge des idées de plus de 30 jours par une tâche planifiée Cloudflare (Cron Trigger) quotidienne.
- **Volume attendu** : quelques centaines à quelques milliers d’idées, moins de 20 utilisateurs. La liste peut être chargée entièrement et filtrée côté client si c’est plus simple.
- **Configuration Cloudflare Access** : fournir dans le README les étapes pour créer l’application Access, la règle avec la liste d’e-mails, la méthode One-time PIN et la durée de session.

### Stack recommandée

| Couche | Choix | Pourquoi |
| --- | --- | --- |
| Langage | TypeScript partout | Un seul langage pour l’interface et l’API, types partagés. |
| Interface | React + Vite (application monopage) | Simple, très répandu, rapide à développer. |
| Styles | Tailwind CSS, avec les couleurs Moutarde en variables | Applique directement l’identité visuelle de la spec. |
| API | Hono, dans le même Worker | Routeur léger fait pour Workers. |
| Base de données | Turso, via le client libSQL compatible Workers (`@libsql/client/web` ou le client serverless de Turso) | Le client Node classique ne fonctionne pas dans un Worker. |
| Accès aux données | Drizzle ORM + drizzle-kit pour les migrations | Schéma typé et migrations versionnées. |
| PWA | vite-plugin-pwa (manifeste, service worker, icônes) | Génère le nécessaire à l’installation ; ajouter `crossorigin="use-credentials"` et `share_target`. |
| Tests | Vitest | Tests de l’API et des règles de filtrage. |
| Build et déploiement | Plugin Vite de Cloudflare + Wrangler | Une commande pour développer, une pour déployer. |

### Environnements

Deux environnements seulement, local et production, chacun avec sa propre base pour ne jamais toucher aux vraies données pendant le développement. Pas de pré-production.

| Environnement | Adresse | Base de données | Connexion |
| --- | --- | --- | --- |
| Local | `http://localhost:5173` | Serveur libSQL local lancé par `turso dev --db-file local.db` | Pas d’Access : utilisateur simulé par la variable `DEV_USER_EMAIL` |
| Production | domaine de production (`PROD_DOMAIN`) | Base Turso « popote » | Cloudflare Access |

**Développement local**

- `npm run dev` lance l’interface et l’API ensemble, dans le moteur local de Workers, avec rechargement à chaud.
- La base locale tourne avec `turso dev`, ce qui évite d’avoir besoin d’Internet ou d’un compte Turso pour développer. Un script remplit la base avec les critères par défaut et une vingtaine d’idées d’exemple.
- Les secrets locaux sont dans `.dev.vars`, jamais versionné ; un fichier `.dev.vars.example` documente les variables.
- La vérification du jeton Access est désactivée uniquement quand l’environnement est « local » ; elle reste obligatoire partout ailleurs.

**Tester sur le téléphone** : l’installation de la PWA et le partage Android exigent HTTPS. Pour les essayer sans déployer, `npm run dev:tunnel` ouvre un tunnel Cloudflare temporaire (`cloudflared tunnel --url http://localhost:5173`) qui donne une adresse HTTPS jetable vers la machine locale, toujours branchée sur la base locale. Le déploiement en production se fait par `npm run deploy`.

## Critères par défaut (provisoires)

Ces critères servent à démarrer et seront remplacés par la liste définitive fournie par le propriétaire.

| Catégorie | Critères |
| --- | --- |
| Type de plat (catégorie du tirage) | Apéro, Entrée, Plat, Dessert, Goûter |
| Appareil | Four, Air fryer, Cookimix, Plaque, Barbecue, Sans cuisson |
| Temps | Rapide (moins de 30 min), Moyen, Long |
| Régime | Végétarien, Sans gluten, Léger |
| Saison | Printemps, Été, Automne, Hiver |

**Étiquettes de départ** : entre amis, fêtes, soir, week-end, lunch box, enfants.

## Hors périmètre (version 1)

- Contenu des recettes (ingrédients, étapes).
- Photos et envoi de fichiers.
- Mode hors connexion.
- Thème sombre.
- Favoris, note sur 5, « Je l’ai cuisinée » et historique.
- Liste de courses.
- Plusieurs listes ou listes personnelles.

## Points ouverts

- **Liste définitive des critères**, à fournir par le propriétaire.
- **Adresse** : domaine de production défini hors dépôt (`PROD_DOMAIN` dans `.env.production`).
