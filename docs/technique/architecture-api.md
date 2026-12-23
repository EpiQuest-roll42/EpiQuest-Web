# Architecture de l'API

L'API (`apps/api`) est une application NestJS 12 en modules ES, avec TypeORM et PostgreSQL ([ADR 0002](../ADR/0002-orm-typeorm.md)). Elle suit le contrat `packages/api-contract/openapi.yaml`, qui fait foi ([ADR 0008](../ADR/0008-contrat-api.md)).

## Dossiers

```
apps/api/src/
├── main.ts                 démarrage : lit l'environnement, crée l'application, écoute
├── app.module.ts           assemble les modules
├── app.setup.ts            préfixe /api/v1, proxy, erreurs, journal des requêtes, Swagger
├── config/                 variables d'environnement (environment.ts), réglages partagés
│                           par tous les modules : adresse du web, horloge (config.module.ts)
├── common/                 ce qui sert à tous les modules : format des erreurs, validation
│                           par le contrat, limite de débit, horloge
├── database/               connexion TypeORM, DataSource de la CLI des migrations
├── migrations/             migrations versionnées, jouées au démarrage
├── health/                 GET /health
├── users/                  entité User et son stockage (UserStore)
├── auth/                   inscription, connexion, sessions, /users/me
├── campaigns/              campagnes, invitations et membres (routes, CampaignStore)
├── characters/             entité Character minimale, en attendant P2-06 (CharacterStore)
└── permissions/            @CampaignAccess : rôle MJ ou joueur vérifié sur chaque route de campagne
```

Un domaine du contrat (utilisateurs, campagnes, personnages, cartes…) devient un module NestJS dans son propre dossier, avec son entité, ses contrôleurs et ses services. Une nouvelle entité s'ajoute aussi à la liste `entities` de `database/database-options.ts`.

Les imports internes se terminent par `.js` (`'./users/user.entity.js'`), comme l'exige la résolution des modules ES de Node.

## Routes

- Toutes les routes du contrat sont sous `/api/v1`.
- `GET /health` est hors du préfixe et hors du contrat. Il répond `{ "status": "ok", "database": "up" }`, ou une erreur 503 si la base ne répond pas. Docker s'en sert pour savoir si l'API est prête. En production, Caddy ne transmet que `/api/*`, donc `/health` n'est pas joignable depuis Internet.
- Swagger est servi sur `/api/docs`, et son JSON sur `/api/docs-json`. Il affiche `openapi.yaml` tel quel, au lieu d'un document généré depuis le code : il décrit donc exactement le contrat relu. Comparer le contrat au code (`oasdiff`) viendra avec les premières routes.

## Erreurs

Toutes les erreurs suivent la RFC 9457, comme le demande le contrat (`application/problem+json`) :

```json
{
  "type": "/problems/validation-error",
  "title": "Bad Request",
  "status": 400,
  "detail": "One or more validation errors occurred.",
  "instance": "/api/v1/auth/register",
  "errors": [{ "field": "password", "code": "too_short", "params": { "min": 12 } }]
}
```

`ProblemDetailsFilter` (`common/problem-details.filter.ts`) les produit à partir des exceptions NestJS (`NotFoundException`, `UnauthorizedException`…). `type` dépend du statut, comme dans les exemples du contrat :

| Statut | `type`                        |
| ------ | ----------------------------- |
| 400    | `/problems/validation-error`  |
| 401    | `/problems/unauthorized`      |
| 403    | `/problems/forbidden`         |
| 404    | `/problems/not-found`         |
| 409    | `/problems/conflict`          |
| 429    | `/problems/too-many-requests` |
| autres | `about:blank`                 |

Pour renvoyer des erreurs par champ (`errors`), un service lève une `ProblemException` (`common/problem.ts`), par exemple avec `validationProblem([...])` ou `conflictProblem([...], detail)`. Le web traduit `code` en message (`fieldErrorMessages.ts`).

Une erreur inattendue devient un 500 :

- en développement, `detail` donne le message de l'erreur ;
- en production (`NODE_ENV=production`), `detail` est absent, pour ne rien révéler du serveur.

Dans les deux cas, l'erreur complète, avec sa pile d'appels, est écrite dans le journal de l'API, avec la méthode et l'adresse de la requête.

## Validation des requêtes

Le corps d'une requête est vérifié **avec le schéma du contrat lui-même**, et non avec une copie dans le code :

```ts
register(@ContractBody('RegisterInput') input: RegisterInput) { … }
```

`ContractBody` (`common/contract-body.ts`) compile le schéma `components.schemas.RegisterInput` de `openapi.yaml` avec Ajv. Une règle changée dans le contrat (longueur du mot de passe, format du pseudo) s'applique donc à l'API sans autre modification, et les longueurs se comptent en caractères, comme dans le formulaire du web. Toutes les erreurs sont renvoyées en une fois, une par champ :

| Règle du schéma        | `code`           | `params`  |
| ---------------------- | ---------------- | --------- |
| `required`             | `required`       |           |
| `minLength`            | `too_short`      | `{ min }` |
| `maxLength`            | `too_long`       | `{ max }` |
| `pattern`, `format`    | `invalid_format` |           |
| `additionalProperties` | `unknown_field`  |           |
| `type`                 | `invalid_type`   |           |

Les paramètres d'URL suivent le même principe : `@ContractQuery('listMyCampaigns')` reprend les paramètres `in: query` de l'opération du contrat, convertit les nombres (`limit=20`), applique les valeurs par défaut et refuse un paramètre inconnu. `minimum` et `maximum` donnent `too_small` (`{ min }`) et `too_large` (`{ max }`).

`ContractBody` accepte une préparation avant la validation : `trimFields('name')` retire les espaces autour du nom d'une campagne, comme le demande le contrat.

Le contrat écrit souvent un objet facultatif ainsi : `nullable: true` avec `allOf: [CharacterBrief]`. Lu à la lettre, OpenAPI 3.0 refuserait `null`, car le `allOf` s'applique quand même. Le validateur le lit comme « `CharacterBrief` ou `null` », comme les types générés pour le web (openapi-typescript).

Un nom de schéma ou d'opération absent du contrat fait échouer le démarrage, et donc les tests.

## Authentification

Les choix sont expliqués dans l'[ADR 0017](../ADR/0017-sessions-et-hachage.md).

**Routes** (contrat, tags Auth et Utilisateurs) :

| Route                     | Rôle                                                                            |
| ------------------------- | ------------------------------------------------------------------------------- |
| `POST /auth/register`     | crée le compte, ouvre une session web (cookie), 409 si e-mail ou pseudo pris    |
| `POST /auth/login`        | ouvre une session web (cookie)                                                  |
| `POST /auth/token`        | ouvre une session mobile, renvoie un jeton `Bearer` (`Cache-Control: no-store`) |
| `POST /auth/logout`       | ferme la session en cours et efface le cookie                                   |
| `GET /users/me`           | utilisateur connecté                                                            |
| `POST /users/me/password` | change le mot de passe et ferme toutes les autres sessions                      |

`PATCH /users/me` (changer de pseudo) n'est pas encore écrit.

**Toutes les routes exigent une session**, sauf celles marquées `@Public()` (inscription, connexion, `/health`). C'est `AuthenticationGuard` (`auth/authentication.guard.ts`), enregistré pour toute l'application, qui le vérifie : un oubli donne donc un 401, jamais une route ouverte par erreur. Dans un contrôleur, `@CurrentSession()` donne la session et son utilisateur.

Le garde lit d'abord l'en-tête `Authorization: Bearer …`, sinon le cookie `lanterne_session`. Un jeton n'est accepté que par le canal qui l'a créé. Un cookie inconnu ou expiré est effacé dans la réponse 401.

**Sessions** (`auth/session.service.ts`, table `sessions`) :

- le jeton est aléatoire (32 octets) ; la base ne garde que son empreinte SHA-256 ;
- une session expire après 7 jours sans activité ou 30 jours après la connexion ; ces durées sont dans `auth/session-policy.ts` ;
- le cookie a les attributs du contrat : `HttpOnly; Secure; SameSite=Strict; Path=/` ;
- les sessions expirées d'un utilisateur sont effacées quand il se reconnecte.

**Mots de passe** (`auth/password-hasher.ts`) : Argon2id, 19 Mio, 2 passes, 1 fil (OWASP). Les règles sont celles du contrat et des maquettes : 12 à 128 caractères. La jauge de robustesse du web (majuscule, chiffre, caractère spécial) conseille sans bloquer, comme le recommande le NIST (SP 800-63B). À la connexion, une adresse inconnue est vérifiée contre une empreinte factice : la réponse 401 et son temps sont les mêmes, que l'adresse existe ou non.

**Limite de débit** (`@nestjs/throttler`, par adresse IP) :

| Routes                                                    | Limite                                               |
| --------------------------------------------------------- | ---------------------------------------------------- |
| `login`, `token` et `users/me/password`, comptés ensemble | 20 essais par 15 minutes, puis 15 minutes de blocage |
| `register`                                                | 10 par heure                                         |
| toutes les autres                                         | 300 par minute                                       |

Au-delà, l'API répond 429 avec `Retry-After`. Derrière un proxy, l'adresse du client vient de `X-Forwarded-For`, seulement si `TRUST_PROXY` le permet (voir « Configuration »). Les compteurs sont en mémoire : ils repartent de zéro au redémarrage, ce qui suffit avec une seule instance de l'API.

## Permissions

Le serveur vérifie les droits sur chaque requête : l'interface peut cacher un bouton, mais c'est l'API qui refuse.

**Qui peut appeler une route** :

| Cas                                                  | Réponse                                             |
| ---------------------------------------------------- | --------------------------------------------------- |
| pas de session                                       | 401                                                 |
| route de campagne, l'utilisateur n'en est pas membre | 404, la même que pour une campagne qui n'existe pas |
| membre, mais sans le rôle demandé                    | 403                                                 |

Le 404 au non-membre vient du contrat : un 403 dirait que la campagne existe.

**Rôle par campagne** : la table `campaign_members` relie un utilisateur à une campagne avec le rôle `gm` (MJ) ou `player` (joueur). Une campagne a un seul MJ (index unique partiel `campaign_members_one_gm_key`). Les routes de création et d'invitation, qui remplissent ces tables, viennent avec P2-05 (#23).

**Dans un contrôleur**, toute route sous `/campaigns/:campaignId` déclare qui y a droit :

```ts
@CampaignAccess('gm')               // MJ seulement
@CampaignAccess('gm', 'player')     // tout membre
@CampaignAccess('player')           // joueurs seulement
```

Le décorateur se met sur une méthode ou sur tout le contrôleur. Il pose `CampaignAccessGuard`, qui lit le rôle de l'utilisateur de la session (jamais un identifiant venu de la requête) et le donne à la route par `@CurrentMembership()` (`{ campaignId, role }`). Le garde passe après l'authentification : sans session, la réponse est 401 avant toute lecture de la campagne.

Le rôle autorise ou non la route. Ce que la route renvoie dépend aussi du rôle (vue MJ ou vue joueur, projection par spectateur) : c'est au service de la route de le faire, avec `membership.role`.

**Tests de toutes les routes** (`tests/accessControl.test.ts`) : le test liste les routes de l'application depuis les métadonnées de NestJS, sans liste à tenir à jour, et vérifie pour chacune :

- sans session, 401, sauf pour les routes publiques, dont la liste est écrite dans le test : en ajouter une se voit en revue ;
- `@CampaignAccess` est présent si et seulement si le chemin contient `:campaignId` ;
- un non-membre reçoit 404, et chaque rôle non autorisé reçoit 403 ;
- la route existe dans le contrat, avec la même méthode.

Une nouvelle route est donc testée dès qu'elle existe, et un oubli de `@CampaignAccess` fait échouer la CI. Les contrôleurs factices de `tests/campaignFixtures.ts` ne servent plus qu'aux tests du garde lui-même (`tests/permissions.test.ts`).

Le jeton d'affichage de la vue joueurs (`X-Display-Token`) viendra avec P2-10.

## Campagnes

Routes du contrat (tag Campagnes) écrites en P2 :

| Route                                             | Qui         | Rôle                                                   |
| ------------------------------------------------- | ----------- | ------------------------------------------------------ |
| `POST /campaigns`                                 | tout compte | crée la campagne ; le créateur en devient le MJ        |
| `GET /campaigns`                                  | tout compte | mes campagnes, avec mon rôle (`myRole`), filtre `role` |
| `POST /invitations/lookup`                        | tout compte | aperçu d'une campagne à partir d'un code               |
| `POST /campaigns/join`                            | tout compte | rejoindre comme joueur, avec ou sans personnage        |
| `GET /campaigns/:campaignId`                      | membre      | vue MJ (avec l'invitation) ou vue joueur               |
| `GET /campaigns/:campaignId/invitation`           | MJ          | code et lien d'invitation                              |
| `GET /campaigns/:campaignId/members`              | membre      | MJ d'abord, puis les joueurs par date d'arrivée        |
| `PUT /campaigns/:campaignId/members/me/character` | joueur      | choisir ou changer son personnage                      |

Modifier, supprimer, quitter une campagne et retirer un membre sont en P3 (`x-phase: P3`). Les séances (`/campaigns/:campaignId/sessions`) ne sont pas encore écrites.

**Un compte peut être MJ d'une campagne et joueur d'une autre** : le rôle est porté par chaque ligne de `campaign_members`, pas par le compte.

**Projection par spectateur** : `GET /campaigns/:campaignId` renvoie `CampaignGmView` au MJ et `CampaignPlayerView` à un joueur. La vue joueur ne contient pas le code d'invitation. Dans la liste des campagnes, `myCharacter` n'apparaît que pour un joueur.

**Invitation** :

- le code est tiré au hasard (`crypto.randomInt`) : 10 caractères de l'alphabet Crockford base32 (sans I, L, O ni U), soit 50 bits, au format `XXXXX-XXXXX` ;
- la saisie ignore la casse : le serveur met le code en majuscules avant de le chercher ;
- le lien est `WEB_URL/rejoindre#CODE` : le code est dans le fragment, que le navigateur n'envoie jamais au serveur ;
- si le code tiré existe déjà (index unique), le serveur en tire un autre, jusqu'à 5 fois ;
- `lookup` et `join` partagent une limite de 30 essais par 15 minutes et par IP, pour qu'on ne puisse pas deviner un code. La création de campagnes est limitée à 30 par heure.

**Personnage** : un joueur rattache un de **ses** personnages, à l'arrivée (`characterId` dans `join`) ou plus tard (`PUT …/members/me/character`).

- Le personnage d'un autre compte répond 404, comme un personnage qui n'existe pas.
- Un personnage n'est que dans une seule campagne à la fois (index unique partiel `campaign_members_character_id_key`) ; sinon, 409 `character_already_in_campaign`.
- Changer de personnage libère le précédent.

La table `characters` n'a pour l'instant que ce que demande `CharacterBrief` (nom, statut, niveau, espèce et classe en `jsonb`, propriétaire). Les routes `/characters` et le reste de la fiche viennent avec P2-06 (#24), qui pourra changer la forme de l'espèce et de la classe une fois le SRD importé (P2-02).

**Erreurs propres aux campagnes** : 404 pour un code d'invitation inconnu ; 409 `already_member` (champ `code`) si l'utilisateur est déjà membre, MJ compris.

**Pagination** : `cursor` est opaque pour le client. Il contient la position dans la liste. Les pages sont triées de façon stable (activité la plus récente d'abord pour les campagnes, `updatedAt` changeant quand un joueur arrive ou choisit son personnage).

## Journal

En développement, chaque requête est journalisée (`GET /health 200 4 ms`), ainsi que les messages `debug`. En production, seuls `log`, `warn`, `error` et `fatal` sont gardés.

## Configuration

L'API lit les variables d'environnement. Lancée hors Docker, elle charge d'abord le `.env` de la racine du dépôt. Les variables déjà définies ne sont pas remplacées.

| Variable                                            | Rôle                                                       | Par défaut              |
| --------------------------------------------------- | ---------------------------------------------------------- | ----------------------- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Accès à la base                                            | Obligatoire             |
| `DB_HOST`                                           | Hôte de PostgreSQL                                         | `localhost`             |
| `DB_PORT`                                           | Port de PostgreSQL                                         | `5432`                  |
| `API_PORT`                                          | Port d'écoute de l'API                                     | `3000`                  |
| `WEB_URL`                                           | Adresse du web, pour les liens d'invitation                | `http://localhost:5173` |
| `TRUST_PROXY`                                       | Nombre de proxys devant l'API, pour lire `X-Forwarded-For` | `0`                     |
| `NODE_ENV`                                          | `production` en production                                 | -                       |

S'il manque une variable obligatoire, l'API refuse de démarrer et nomme toutes celles qui manquent. Dans `docker compose`, `DB_HOST` et `DB_PORT` sont fixés par `compose.yaml` (`db`, `5432`).

## Base de données et migrations

- `synchronize` est toujours désactivé : le schéma ne change que par migration (ADR 0002).
- L'API joue les migrations en attente à chaque démarrage (`migrationsRun`). Une base neuve est donc prête après `docker compose up`.
- Les tables `campaigns` et `campaign_members` (clé primaire `campaign_id, user_id`) gardent le rôle de chaque membre ; supprimer une campagne ou un utilisateur supprime ses lignes de `campaign_members`. `campaigns.invitation_code` est unique.
- La table `characters` appartient à un utilisateur (`owner_id`). `campaign_members.character_id` la référence ; supprimer le personnage le retire de la campagne (`ON DELETE SET NULL`).
- La table `sessions` référence `users` (`ON DELETE CASCADE`) et a un index unique sur `token_hash`.
- La table `users` (première migration) a des index uniques sur `lower(username)` et `lower(email)`, car le contrat demande une unicité insensible à la casse. Ces index sont déclarés dans l'entité avec `synchronize: false`, pour que TypeORM ne cherche pas à les supprimer.

Commandes, à lancer avec la base démarrée (`docker compose up db`) :

```bash
pnpm --filter @lanterne/api migration:generate src/migrations/AddCampaigns
pnpm --filter @lanterne/api migration:run
pnpm --filter @lanterne/api migration:revert
```

`migration:generate` compare les entités à la base et écrit la migration correspondante. Relisez-la en PR comme du code. Si elle sort vide, c'est que les entités et la base sont déjà d'accord.

## Tests

`pnpm --filter @lanterne/api test` lance Vitest. Les décorateurs de NestJS ont besoin des métadonnées de types, que le compilateur par défaut de Vitest ne produit pas : `vitest.config.ts` passe donc par SWC (`unplugin-swc`).

Les tests (`tests/testApp.ts`) créent l'application avec la même configuration que `main.ts` (`configureApp`), les vrais modules, la vraie limite de débit et le vrai hachage. Seul le stockage change : les services passent par `UserStore`, `SessionStore`, `MembershipStore`, `CampaignStore` et `CharacterStore`, que les tests remplacent par des versions en mémoire (`tests/memoryStores.ts`), avec une horloge qu'ils avancent pour vérifier l'expiration des sessions. Ils tournent donc sans PostgreSQL, y compris dans la CI.

Les réponses sont comparées aux schémas du contrat (`tests/contractShape.ts`, `expectContractShape(body, 'CampaignGmView')`) : un champ manquant ou en trop par rapport au contrat fait échouer le test.

Les versions TypeORM de ces stockages sont vérifiées à la main contre une vraie base. Les tests de l'API contre PostgreSQL en CI viendront avec P2-20 (#37).

## Docker

`apps/api/Dockerfile` construit l'API dans le monorepo, puis `pnpm deploy` copie seulement `dist` et les dépendances de production, dont le contrat. L'image finale tourne avec l'utilisateur `node` et non root. Dans `compose.yaml`, le service `api` démarre une fois la base prête, et Docker le déclare `healthy` quand `/health` répond.
