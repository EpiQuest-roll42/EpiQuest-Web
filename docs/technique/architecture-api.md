# Architecture de l'API

L'API (`apps/api`) est une application NestJS 12 en modules ES, avec TypeORM et PostgreSQL ([ADR 0002](../ADR/0002-orm-typeorm.md)). Elle suit le contrat `packages/api-contract/openapi.yaml`, qui fait foi ([ADR 0008](../ADR/0008-contrat-api.md)).

## Dossiers

```
apps/api/src/
├── main.ts                 démarrage : lit l'environnement, crée l'application, écoute
├── app.module.ts           assemble les modules
├── app.setup.ts            préfixe /api/v1, proxy, erreurs, journal des requêtes, Swagger
├── config/environment.ts   lit et vérifie les variables d'environnement
├── common/                 ce qui sert à tous les modules : format des erreurs, validation
│                           par le contrat, limite de débit, horloge
├── database/               connexion TypeORM, DataSource de la CLI des migrations
├── migrations/             migrations versionnées, jouées au démarrage
├── health/                 GET /health
├── users/                  entité User et son stockage (UserStore)
└── auth/                   inscription, connexion, sessions, /users/me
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

Un nom de schéma absent du contrat fait échouer le démarrage, et donc les tests.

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

## Journal

En développement, chaque requête est journalisée (`GET /health 200 4 ms`), ainsi que les messages `debug`. En production, seuls `log`, `warn`, `error` et `fatal` sont gardés.

## Configuration

L'API lit les variables d'environnement. Lancée hors Docker, elle charge d'abord le `.env` de la racine du dépôt. Les variables déjà définies ne sont pas remplacées.

| Variable                                            | Rôle                                                       | Par défaut  |
| --------------------------------------------------- | ---------------------------------------------------------- | ----------- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Accès à la base                                            | Obligatoire |
| `DB_HOST`                                           | Hôte de PostgreSQL                                         | `localhost` |
| `DB_PORT`                                           | Port de PostgreSQL                                         | `5432`      |
| `API_PORT`                                          | Port d'écoute de l'API                                     | `3000`      |
| `TRUST_PROXY`                                       | Nombre de proxys devant l'API, pour lire `X-Forwarded-For` | `0`         |
| `NODE_ENV`                                          | `production` en production                                 | -           |

S'il manque une variable obligatoire, l'API refuse de démarrer et nomme toutes celles qui manquent. Dans `docker compose`, `DB_HOST` et `DB_PORT` sont fixés par `compose.yaml` (`db`, `5432`).

## Base de données et migrations

- `synchronize` est toujours désactivé : le schéma ne change que par migration (ADR 0002).
- L'API joue les migrations en attente à chaque démarrage (`migrationsRun`). Une base neuve est donc prête après `docker compose up`.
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

Les tests (`tests/testApp.ts`) créent l'application avec la même configuration que `main.ts` (`configureApp`), les vrais modules, la vraie limite de débit et le vrai hachage. Seul le stockage change : les services passent par `UserStore` et `SessionStore`, que les tests remplacent par des versions en mémoire (`tests/memoryStores.ts`), avec une horloge qu'ils avancent pour vérifier l'expiration des sessions. Ils tournent donc sans PostgreSQL, y compris dans la CI.

Les versions TypeORM de ces stockages sont vérifiées à la main contre une vraie base. Les tests de l'API contre PostgreSQL en CI viendront avec P2-20 (#37).

## Docker

`apps/api/Dockerfile` construit l'API dans le monorepo, puis `pnpm deploy` copie seulement `dist` et les dépendances de production, dont le contrat. L'image finale tourne avec l'utilisateur `node` et non root. Dans `compose.yaml`, le service `api` démarre une fois la base prête, et Docker le déclare `healthy` quand `/health` répond.
