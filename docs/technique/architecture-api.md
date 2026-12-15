# Architecture de l'API

L'API (`apps/api`) est une application NestJS 12 en modules ES, avec TypeORM et PostgreSQL ([ADR 0002](../ADR/0002-orm-typeorm.md)). Elle suit le contrat `packages/api-contract/openapi.yaml`, qui fait foi ([ADR 0008](../ADR/0008-contrat-api.md)).

## Dossiers

```
apps/api/src/
├── main.ts                 démarrage : lit l'environnement, crée l'application, écoute
├── app.module.ts           assemble les modules
├── app.setup.ts            préfixe /api/v1, erreurs, journal des requêtes, Swagger
├── config/environment.ts   lit et vérifie les variables d'environnement
├── common/                 ce qui sert à tous les modules (format des erreurs)
├── database/               connexion TypeORM, DataSource de la CLI des migrations
├── migrations/             migrations versionnées, jouées au démarrage
├── health/                 GET /health
└── users/                  entité User (première migration)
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
  "type": "about:blank",
  "title": "Not Found",
  "status": 404,
  "detail": "Cannot GET /api/v1/x",
  "instance": "/api/v1/x"
}
```

`ProblemDetailsFilter` (`common/problem-details.filter.ts`) les produit à partir des exceptions NestJS (`NotFoundException`, `ConflictException`…). Une erreur inattendue devient un 500 :

- en développement, `detail` donne le message de l'erreur ;
- en production (`NODE_ENV=production`), `detail` est absent, pour ne rien révéler du serveur.

Dans les deux cas, l'erreur complète, avec sa pile d'appels, est écrite dans le journal de l'API, avec la méthode et l'adresse de la requête.

## Journal

En développement, chaque requête est journalisée (`GET /health 200 4 ms`), ainsi que les messages `debug`. En production, seuls `log`, `warn`, `error` et `fatal` sont gardés.

## Configuration

L'API lit les variables d'environnement. Lancée hors Docker, elle charge d'abord le `.env` de la racine du dépôt. Les variables déjà définies ne sont pas remplacées.

| Variable                                            | Rôle                       | Par défaut  |
| --------------------------------------------------- | -------------------------- | ----------- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Accès à la base            | Obligatoire |
| `DB_HOST`                                           | Hôte de PostgreSQL         | `localhost` |
| `DB_PORT`                                           | Port de PostgreSQL         | `5432`      |
| `API_PORT`                                          | Port d'écoute de l'API     | `3000`      |
| `NODE_ENV`                                          | `production` en production | -           |

S'il manque une variable obligatoire, l'API refuse de démarrer et nomme toutes celles qui manquent. Dans `docker compose`, `DB_HOST` et `DB_PORT` sont fixés par `compose.yaml` (`db`, `5432`).

## Base de données et migrations

- `synchronize` est toujours désactivé : le schéma ne change que par migration (ADR 0002).
- L'API joue les migrations en attente à chaque démarrage (`migrationsRun`). Une base neuve est donc prête après `docker compose up`.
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

Les tests créent l'application avec la même configuration que `main.ts` (`configureApp`) et remplacent la base par un faux `DataSource`. Ils tournent sans PostgreSQL, y compris dans la CI.

## Docker

`apps/api/Dockerfile` construit l'API dans le monorepo, puis `pnpm deploy` copie seulement `dist` et les dépendances de production, dont le contrat. L'image finale tourne avec l'utilisateur `node` et non root. Dans `compose.yaml`, le service `api` démarre une fois la base prête, et Docker le déclare `healthy` quand `/health` répond.
