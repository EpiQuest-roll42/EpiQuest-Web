# Architecture de l'application web

Cette page explique comment est organisée l'application web (`apps/web`) et comment y ajouter un écran. Elle s'adresse à toute personne qui reprend le code.

## Le principe : MVVM

L'application suit l'architecture **MVVM**, décrite dans le schéma `docs/EpiQuest - Architecture MVVM.pdf` :

```
View  ──────────►  ViewModel  ──────────►  Model  ──────────►  API
composants React   hooks + TanStack Query  repositories          (P2)
affiche l'état     calcule l'état d'écran  données simulées (P1)
                   et expose les commandes ou client HTTP (P2)
```

- Une **View** n'appelle jamais l'API ni un repository et ne lit pas l'adresse : elle affiche l'état que lui donne son ViewModel et déclenche ses commandes.
- Un **ViewModel** ne connaît pas l'affichage : il expose un état d'écran (`campaigns`, `isLoading`, `error`…) et des commandes (`refresh`…).
- Le **Model** ne connaît pas React : ce sont des interfaces TypeScript et leurs implémentations.

En P1, le Model renvoie des **données simulées**. En P2, on passe au client HTTP **sans toucher aux Views ni aux ViewModels** : seule l'implémentation choisie change. C'est la raison d'être de cette séparation.

## Les dossiers de `src/`

| Dossier                | Rôle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`                 | Le **câblage** : point d'entrée, choix de l'implémentation des repositories (`createRepositories`), contexte React, client TanStack Query, routes (`routes.tsx`), mises en page (`layout/`), garde de session, fourniture du stockage de la préférence de palette (`ThemePreferenceStorageProvider`), palette partagée (`ThemePreferenceLayout`, `useThemePalette`) et application de `data-theme` (`themePreferenceDom`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `models/api/`          | `schema.d.ts`, les types **générés** depuis le contrat d'API. Ce fichier n'est pas commité.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `models/repositories/` | Interfaces par ressource, mocks User/Character/Dice/Map/SRD, `mock` et `http` pour Auth/Campaign/Session/User et la vue joueurs (scène, jets publics), `ApiError`, `apiClient` et `Repositories`. Les fonctions communes : `apiResult` pour les repositories `http` (`unwrap` renvoie les données ou lève l'`ApiError` de la réponse, `throwOnError` pour une réponse sans contenu), `mockApi` pour les mocks (`mockApiError` construit le `Problem` d'un statut, `clone` copie une donnée, `paginate` découpe une liste par curseur comme l'API) et `mockCellSets` pour les ensembles de cases de la carte simulée (brouillard, zones explorées).                                                                                                                                                                                                                                                                                      |
| `models/preferences/`  | Les préférences de l'utilisateur gardées dans le navigateur : choix de palette (`themePreferenceStorage`) et mode du système (`systemColorScheme`). Pas de version `mock` ni `http` : rien ne passe par l'API. Voir [theme.md](theme.md#le-choix-de-lutilisateur).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `viewModels/`          | Un hook par écran (`useCampaignList`, `useLogin`, `useRegister`, `useJoinCampaign`, `useProfile`, `usePlayerDisplay`), le formulaire de code d'invitation de la liste des campagnes (`useInvitationCodeForm`), les adresses des écrans d'une campagne (`campaignPaths`), les hooks partagés `useSession` et `useThemePreference`, l'envoi d'un formulaire (`useFormMutation`) et sa version pour la connexion et l'inscription (`useAuthenticationForm`), la requête commune de la vue joueurs (`usePlayerDisplayQuery`), les vérifications de champ communes (`fieldChecks` : champ obligatoire, longueur en caractères), la traduction des codes d'erreur de champ (`fieldErrorMessages`), les erreurs et le focus des formulaires (`formErrors`), la jauge du mot de passe (`passwordStrength`), les règles du pseudo communes à l'inscription et au profil (`usernameRules`) et la page où revenir après la connexion (`returnTo`). |
| `views/`               | Les écrans, un par route (`CampaignListView`, `LoginView`…), les champs saisis sur plusieurs écrans (`fields.tsx` : `EmailField`, `UsernameField`, `InvitationCodeField`) et les styles communs à la connexion et à l'inscription (`AuthForm.module.css`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `components/`          | Les composants de la charte : bouton (`Button`), champ (`TextField`), pion (`Token`), bascule de palette (`ThemeToggle`), formulaire (`Form`), message d'erreur d'un formulaire (`FormAlert`), liste de détails (`DetailList`) et le focus demandé par un ViewModel (`useRequestedFocus`), décrits dans [composants.md](composants.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `theme/`               | Les variables de la charte (palettes, typographie, échelles, focus, animations) et les styles globaux, décrits dans [theme.md](theme.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `tests/`               | Les tests (Vitest, Testing Library et axe).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

### Les règles d'import, vérifiées par le lint

| Une View peut importer         | Une View ne peut pas importer                                                                                         |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| les ViewModels, les composants | `models/`, `openapi-fetch`, `react-router`, `app/repositoriesContext`, `app/createRepositories`, les données simulées |

| Un ViewModel peut importer                                                                   | Un ViewModel ne peut pas importer |
| -------------------------------------------------------------------------------------------- | --------------------------------- |
| `app/repositoriesContext`, les types de `models/`, `react-router` (lire l'adresse, naviguer) | `views/`, `components/`           |

Ces règles sont dans `eslint.config.mjs` (`no-restricted-imports`) : un import interdit fait échouer `pnpm lint`, donc la CI. Interdire `react-router` aux Views oblige à passer par un ViewModel pour tout ce qui touche à l'adresse (fragment, redirection, retour après connexion), et donc à pouvoir le tester seul.

## Les types de l'API

Les types viennent du contrat d'API (`packages/api-contract/openapi.yaml`, ADR 0008), générés par `openapi-typescript` :

- le script `generate:api` du paquet web écrit `src/models/api/schema.d.ts` ;
- les options `--root-types --root-types-no-schema-prefix` exportent chaque schéma du contrat sous son propre nom : `import type { CampaignSummaryPage } from '../models/api/schema';` ;
- le fichier n'est **pas commité** (il est ignoré par Git, Prettier et ESLint) : turbo le régénère avant `typecheck`, `build` et `test`, et le régénère dès que le contrat ou la version du générateur change ;
- un schéma renommé dans le contrat fait échouer `tsc` à l'endroit exact où il est utilisé.

Pour le régénérer à la main : `pnpm --filter @lanterne/web generate:api`.

## Données simulées ou API réelle

L'implémentation des repositories est choisie **à un seul endroit**, `src/app/createRepositories.ts`, selon ces variables d'environnement (voir `.env.example`) :

| Variable            | Valeurs                        | Par défaut                                                                                 |
| ------------------- | ------------------------------ | ------------------------------------------------------------------------------------------ |
| `VITE_API_MODE`     | `mock` ou `http`               | `mock` en développement, **obligatoire** en production                                     |
| `VITE_API_BASE_URL` | URL de l'API                   | `http://localhost:3000/api/v1` en développement, **obligatoire** en production avec `http` |
| `VITE_MOCK_SESSION` | `authenticated` ou `anonymous` | `authenticated` ; lue seulement avec `mock`, pour simuler un visiteur connecté ou non      |

- En production, une variable absente, ou `mock`, **empêche l'application de démarrer**, avec un message clair : un site en ligne ne doit jamais afficher de données inventées. Une valeur inconnue de `VITE_MOCK_SESSION` empêche aussi le démarrage.
- Les données simulées sont chargées par un `import()` dynamique : elles **ne figurent pas** dans le build de production.
- Les repositories `http` partagent **un seul client** (`models/repositories/apiClient.ts`), qui envoie le cookie de session (`credentials: 'include'`, ADR 0008). Les repositories de la vue joueurs envoient le jeton dans `X-Display-Token` avec `credentials: 'omit'` (contrat, `displayAuth`).
- Vite charge le `.env` de la racine du dépôt (`envDir: '../..'` dans `apps/web/vite.config.ts`), cohérent avec l'emplacement indiqué par `.env.example`.

Les implémentations `mock` sont créées par une fonction (`createMockCampaignRepository()`, `createMockCharacterRepository()`, `createMockDiceRepository()`, `createMockMapRepository()`, `createMockPlayerRollRepository()`, `createMockPlayerSceneRepository()`, `createMockSessionRepository()`) : chaque appel donne une instance neuve, avec ses propres données. Elles renvoient des **copies**, comme le ferait le réseau. `createMockSessionRepository(null)` simule un visiteur non connecté. Les mocks Auth, User et Session peuvent partager un même état créé par `createMockUserState()` ; sans état partagé fourni, chaque factory reste isolée. `createRepositories` enregistre Auth, Campaign, DisplaySession, PlayerRoll, PlayerScene et Session, et **crée un seul état pour Auth et Session** : se connecter par `auth.login` change l'utilisateur que renvoie `session.getCurrentUser`. Les mocks User, Character, Dice, Map et SRD restent des factories indépendantes pour le moment.

Les mocks incluent un scénario de démonstration fictif défini dans `src/models/repositories/mockDemoData.ts` : l’utilisateur connecté est GM de « La Mine perdue » et joueur dans « Les Brumes du Nord », où son personnage Mira référence les entrées SRD synthétiques. Cette dernière campagne contient aussi une carte « Le vieux phare » avec Mira et une créature, ainsi que des jets de dés prédéfinis. La scène joueurs simulée fournit un ordre d'initiative sans scores, et cinq jets publics prédéfinis. Les données restent en mémoire et chaque repository conserve son propre état.

La liste des campagnes du compte de démo (`mockCampaignRepository`) contient 23 campagnes, pour couvrir les cas de l'écran « Mes campagnes » :

- **Plus d'une page** avec la taille par défaut du contrat (`limit` à 20) : « Charger plus » apparaît sous « Toutes », et la deuxième page contient 3 campagnes. Les filtres « Je suis MJ » (19) et « Je joue » (4) tiennent sur une page.
- **Les nombres de joueurs** : une campagne MJ sans joueur (« La Crypte du Veilleur ») et une campagne où le compte de démo est le seul joueur (« Les Sentiers de Givre »).
- **Un joueur sans personnage** (« Le Phare des Noyés », `myCharacter: null`) : la carte n'affiche pas « Ouvrir ma fiche ».
- **Les longueurs maximales du contrat** : un nom de campagne de 60 caractères, un pseudo de MJ de 20 caractères et un nom de personnage de 60 caractères (« Les Cendres d’Orvalle »).

Chaque personnage affiché sur une carte (Mira, Tobin et Aldérick) a sa fiche dans `mockCharacterRepository`, dans la même campagne : la liste `MOCK_DEMO_CAMPAIGN_CHARACTERS` de `mockDemoData.ts` les relie, et un test le vérifie. Les identifiants ajoutés sont dans les groupes `8100` (campagnes), `8200` (personnages), `8300` (autres MJ) et `8400` (campagne à rejoindre) : ceux que génèrent `create` et la création de personnage restent dans le groupe `8000` et ne peuvent pas les rejoindre.

**Rejoindre une campagne avec les données simulées** : le code `B4STN-M4R3S` (`MOCK_DEMO_JOINABLE_INVITATION_CODE`) donne l'aperçu du « Bastion des Marées », une campagne dont l'utilisateur n'est pas encore membre ; la rejoindre l'ajoute à la fin de sa liste, comme joueur sans personnage. Le code `7KQ2M-9XMAT` de « La Mine perdue » donne aussi un aperçu, mais la rejoindre répond 409 `already_member`, puisque l'utilisateur en est le MJ. Tout autre code au bon format répond 404, un code au mauvais format 400.

**Se connecter avec les données simulées** (`VITE_MOCK_SESSION=anonymous`) :

| Adresse e-mail                    | Mot de passe              |
| --------------------------------- | ------------------------- |
| `roleplaymaster@example.test`     | `SuperSecurePassword123!` |
| `gardiennedesbrumes@example.test` | `SuperSecurePassword123!` |

- Ce compte n'existe que dans les données simulées, absentes du build de production : ce n'est pas un secret. C'est le compte de l'état partagé `mockUserState` (`MOCK_USER`, `MOCK_USER_PASSWORD`), exporté par `mockAuthRepository` sous le nom `MOCK_LOGIN` pour les tests. Un compte créé par `register` peut aussi se connecter, puisqu'il est dans le même état.
- Le second compte, « GardienneDesBrumes » (`MOCK_OTHER_USER`), existe toujours dans l'état simulé : il montre le 409 `already_taken` sans écrire de test. Choisir son pseudo dans le profil, ou son pseudo ou son adresse à l'inscription, affiche « déjà utilisé » sous le champ.
- La connexion simulée (`mockAuthRepository.login`) répond comme l'API : 400 avec un code `required` pour un champ vide, **le même 401** pour un mauvais mot de passe et pour une adresse inconnue, 429 après 5 échecs d'affilée (`MOCK_MAX_FAILED_LOGINS`). Dans l'application, elle répond après 300 ms (`MOCK_LOGIN_DELAY_MS`, passé par `createRepositories`), quel que soit le cas, pour qu'on voie l'état « en cours » ; dans les tests, le délai vaut 0 par défaut.
- Une connexion réussie change l'utilisateur courant de l'état (`currentUserId`) : `session.getCurrentUser()` le renvoie ensuite, comme le ferait le cookie de session. Avec `VITE_MOCK_SESSION=anonymous`, l'état vient de `createSignedOutMockUserState()` : le compte de démonstration existe, mais personne n'est connecté.
- Dans un test, un visiteur qui doit pouvoir se connecter reçoit les deux repositories du même état : `const state = createSignedOutMockUserState()`, puis `createMockAuthRepository(state)` et `createMockSessionRepository(undefined, state)`.

## Routing

Le routing utilise React Router 8 en mode « data » (ADR 0011). Les routes sont décrites dans `src/app/routes.tsx` (`appRoutes`), et le routeur est créé dans `src/app/App.tsx` : les tests créent ainsi leur propre routeur en mémoire à partir des mêmes routes.

### Les routes

| Adresse                              | View                                         | Accès                       | Chargement   |
| ------------------------------------ | -------------------------------------------- | --------------------------- | ------------ |
| `/`                                  | -                                            | redirige vers `/campagnes`  | -            |
| `/connexion`                         | `LoginView`                                  | public                      | immédiat     |
| `/inscription`                       | `RegisterView`                               | public                      | immédiat     |
| `/campagnes`                         | `CampaignListView`                           | connecté                    | immédiat     |
| `/campagnes/:campaignId`             | `GameMasterView`                             | connecté                    | à la demande |
| `/campagnes/nouvelle`                | à écrire                                     | connecté                    | -            |
| `/campagnes/:campaignId/partie`      | à écrire                                     | connecté                    | -            |
| `/campagnes/:campaignId/preparation` | à écrire                                     | connecté                    | -            |
| `/campagnes/:campaignId/quitter`     | à écrire                                     | connecté                    | -            |
| `/campagnes/:campaignId/transferer`  | à écrire                                     | connecté                    | -            |
| `/personnages/:characterId`          | à écrire                                     | connecté                    | -            |
| `/rejoindre`                         | `JoinCampaignView` (par `JoinCampaignRoute`) | connecté                    | immédiat     |
| `/profil`                            | `ProfileView`                                | connecté                    | immédiat     |
| `/vue-joueurs`                       | `PlayerDisplayView`                          | public (aide sans campagne) | à la demande |
| `/vue-joueurs/:campaignId`           | `PlayerDisplayView`                          | public (jeton d'affichage)  | à la demande |
| toute autre adresse                  | `NotFoundView`                               | public                      | immédiat     |

Les adresses **« à écrire »** mènent à des écrans **pas encore écrits**, déjà liés depuis la liste des campagnes pour ne pas les oublier : création (« Créer une campagne », panneau « Passer MJ »), préparation de la campagne par le MJ (« Préparer » : cartes, rencontres, notes, PNJ, lieux, quêtes et documents), partie en cours (« Rejoindre la partie »), confirmation pour quitter (« Quitter la campagne… »), choix du nouveau MJ (« Transférer le rôle de MJ… ») et fiche du personnage (« Ouvrir ma fiche »). Elles sont construites par `viewModels/campaignPaths.ts`, et nulle part ailleurs. « Ouvrir la vue MJ » mène à `/campagnes/:campaignId`, comme le titre de la carte. Tant que leur route n'existe pas, elles affichent la page introuvable, sauf `/campagnes/nouvelle`, prise par `/campagnes/:campaignId`, qui affiche la vue MJ. Chaque route s'ajoutera à côté de `:campaignId` : React Router classe les segments fixes avant les paramètres, `campagnes/nouvelle` passera donc devant sans autre changement.

### Les mises en page

```
RouteTitleLayout             route racine sans path : titre, focus, région de statut
├── ThemePreferenceLayout    route sans path : le seul état de palette, partagé
│   ├── AuthLayout           route sans path : panneau de marque, main, bascule de palette en pied de page
│   │   └── /connexion, /inscription
│   └── AppLayout            lien d'évitement, barre (marque, navigation, bascule de palette), main
│       └── les autres routes, sauf /vue-joueurs
└── PlayerDisplayLayout      un main seul : pas de navigation sur l'écran partagé
    └── /vue-joueurs (et /vue-joueurs/:campaignId)
```

- **`AuthLayout`** sert aux écrans d'accès, avant la connexion : un panneau de marque (logo, nom, accroche), le `main` et un pied de page (`<footer>`) avec la bascule de palette, en bas à droite. Elle n'a **pas de navigation**, puisque ses liens mènent à des écrans protégés. C'est une route **sans `path`** : elle choisit seulement la mise en page, et ses enfants gardent leur adresse (`/connexion`, pas `/auth/connexion`).
- **`ThemePreferenceLayout`** porte le seul état de palette et pose `data-theme` sur `<html>` ; l'`AuthLayout` et l'`AppLayout` le lisent avec `useThemePalette()`. Comme elle reste affichée de la connexion à l'application, un choix fait sur l'une reste appliqué sur l'autre (voir [theme.md](theme.md#le-choix-de-lutilisateur)).

- **`AppLayout`** affiche, dans cet ordre, le lien d'évitement « Aller au contenu » (WCAG 2.4.1), la barre de l'application et le `main`. La barre (`<header>`, styles dans `AppLayout.module.css`) contient, de gauche à droite, la marque (`LanternLogo` et le nom, lien vers `/campagnes`), la navigation (`aria-label="Navigation principale"`, avec des `NavLink` qui posent `aria-current="page"`) et les actions (la bascule de palette). L'ordre de tabulation suit cet ordre visuel. Sur un petit écran, la navigation passe sous la marque. Le lien d'évitement déplace le focus sur le `main` sans modifier le fragment de l'adresse, qui porte le code d'invitation de `/rejoindre`.
- **`PlayerDisplayLayout`** ne garde que le `main` : la vue joueurs est affichée sur l'écran partagé, sans lien vers les écrans du MJ. Il impose la palette « table de jeu » et le texte agrandi, sur `<html>` (voir [theme.md](theme.md#la-vue-joueurs)).
- Chaque page n'a donc qu'**un seul** `main`, fourni par sa mise en page. Une View ne crée jamais de `main`.

### Le titre de page

Chaque route affichée déclare son titre dans son champ `handle`, typé par `RouteHandle` (`src/app/RouteHandle.ts`) :

```ts
handle: { title: 'Mes campagnes' } satisfies RouteHandle,
```

La route racine l'applique à `document.title` sous la forme `Mes campagnes · Lanterne` (WCAG 2.4.2). Le titre de l'onglet, le `h1` de la page et le lien de navigation portent le **même nom**. Une route sans titre affiche « Lanterne », et un test fait échouer la CI si une route affichée n'en déclare pas.

### Le focus après navigation

- Au **premier chargement**, le focus ne bouge pas : le navigateur et le lecteur d'écran commencent en haut de la page. Une redirection immédiate (par exemple de `/` vers `/campagnes`) compte comme le premier chargement.
- Après **chaque navigation**, le focus va sur le `h1` de la nouvelle page, que le lecteur d'écran annonce. Chaque `h1` a donc `tabIndex={-1}` : il peut recevoir le focus par le code, sans entrer dans l'ordre de tabulation.
- Si le `h1` n'est pas encore affiché (session en cours de vérification), la demande reste en attente jusqu'à son apparition. Une nouvelle navigation annule la demande précédente.
- Ce mécanisme existe **une seule fois**, dans la route racine : une View ne déplace jamais le focus après une navigation.

### La région de statut

Une région `role="status"` **toujours présente**, dans le `main` de chaque mise en page, annonce les chargements : « Chargement de la page… » pendant le chargement d'un écran à la demande, « Vérification de la session… » pendant celle de la session. Un composant qui a un message à annoncer appelle `useRouteStatus(message)`, et le dernier message actif est affiché.

### Les routes protégées

- `RequireAuthentication` (`src/app/`) utilise le ViewModel `useSession`. Pendant la vérification, il n'affiche **rien** de la page protégée. Pour un visiteur non connecté, il redirige vers `/connexion` en gardant l'adresse demandée, fragment compris, dans l'état de navigation (`returnTo`).
- `useSession` lit la session par `SessionRepository.getCurrentUser` (opération `getCurrentUser` du contrat). Un 401 de l'API signifie « non connecté », pas une erreur ; les autres erreurs affichent un message dans un `role="alert"`.
- Après la connexion, `useLogin` renvoie vers `returnTo` **seulement s'il désigne une adresse du site** : l'adresse est résolue avec `new URL` et son `origin` est comparé à celui du site ; sinon, le retour se fait vers `/campagnes` (OWASP, redirections non validées).
- Ces vérifications ne servent que l'interface. Les permissions sont **toujours** vérifiées par le serveur : masquer une page ne protège aucune donnée.

### Les fragments d'adresse

Le code d'invitation et le jeton d'affichage sont passés dans le **fragment** (`#…`), jamais dans un paramètre `?…=` : le navigateur n'envoie jamais le fragment au serveur, qui ne peut donc pas l'écrire dans ses journaux.

- **`/rejoindre#XXXXX-XXXXX`** : `useJoinCampaign` lit le code et en pré-remplit le champ « Code d'invitation ». Il est conservé pendant un passage par `/connexion`. Le formulaire « Rejoindre une campagne » de la liste (`useInvitationCodeForm`) ne rejoint rien lui-même : il ouvre cette adresse avec le code saisi, ou avec celui d'un lien d'invitation collé tel quel.
  - **Deux étapes** : « Vérifier » envoie le code à `lookupInvitation` (`POST /invitations/lookup`) et affiche l'aperçu de la campagne (nom, MJ, nombre de joueurs) ; « Rejoindre » l'envoie à `join` (`POST /campaigns/join`), invalide la liste des campagnes, puis ouvre `/campagnes/:campaignId` en remplaçant l'entrée d'historique. « Annuler » revient au code, gardé dans le champ. Le choix du personnage (`characterId`) n'est pas demandé ici : il se fera plus tard, avec `setMyCharacter`.
  - **Le code est normalisé avant l'envoi** (`normalizeInvitationCode`) : lien collé réduit à son fragment, majuscules, espaces retirés, tiret ajouté entre les deux groupes de cinq caractères. Il est ensuite comparé au format du contrat (`InvitationCode`, alphabet Crockford sans I, L, O ni U) : un code mal formé n'est jamais envoyé. Le code part toujours dans le **corps** de la requête, jamais dans l'adresse.
  - **`JoinCampaignRoute`** (`src/app/`) remonte l'écran quand seul le fragment change, par exemple quand un autre lien d'invitation est collé dans la barre d'adresse : le navigateur ne recharge pas la page, et l'écran repartirait sinon de l'ancien code, de son aperçu ou de son erreur.
  - Après avoir rejoint, `/campagnes/:campaignId` affiche pour l'instant `GameMasterView` à tout le monde : la page d'une campagne vue par un joueur reste à écrire.
- **`/vue-joueurs/:campaignId#<jeton>`** : `usePlayerDisplay` capture le jeton **une seule fois**, en mémoire, puis le retire de l'adresse par une navigation React Router qui remplace l'entrée d'historique. Ni l'adresse affichée, ni l'état du routeur, ni l'historique ne contiennent plus le jeton. Il n'est jamais écrit dans `localStorage`, `sessionStorage` ni la console. Les repositories de scène et de jets publics chargent leurs données avec ce jeton, sans cookie du MJ. Sans jeton ou identifiant de campagne, la page explique d'ouvrir la vue depuis l'écran du MJ.
- `usePlayerScene` transforme le brouillard binaire de la carte party en cases visibles, explorées ou masquées, puis ne présente que les pions autorisés sur ces cases. `usePlayerRolls` ne conserve que les jets publics parmi les cinq plus récents. `PlayerDisplayView` affiche la carte et les jets en lecture seule et fournit aussi une liste accessible des pions et de leurs coordonnées.

### Le chargement à la demande

`GameMasterView` et `PlayerDisplayView`, les écrans les plus lourds, sont chargés avec le champ `lazy` des routes : le build en fait des fichiers séparés, téléchargés seulement quand on ouvre ces pages. Si l'application démarre directement sur l'une d'elles, la route racine affiche `RouteHydrateFallback` le temps du téléchargement.

### Ce que les routes ne font pas

Les `loader` et `action` de React Router ne sont **pas** utilisés : les données passent par les ViewModels et TanStack Query. Un `loader` appellerait le Model sans passer par un ViewModel. Tout ajout est refusé en revue, sauf nouvelle ADR (ADR 0011).

## Ajouter un écran

1. **Le type** : il existe déjà dans `schema.d.ts` s'il est dans le contrat. Sinon, on modifie d'abord le contrat (ADR 0008).
2. **Le Model** : ajouter la méthode à l'interface du repository (par exemple `CampaignRepository`), puis à ses deux implémentations, `mock` et `http`. Une méthode n'est ajoutée que lorsqu'un écran en a besoin.
3. **Le ViewModel** : un hook dans `viewModels/`, qui utilise `useRepositories()` et TanStack Query, et expose un **état d'écran** et des **commandes**, jamais l'objet brut de TanStack Query. S'il a besoin de l'adresse, c'est lui qui utilise `react-router`, pas la View.
4. **La View** : un composant dans `views/`, qui n'utilise que son ViewModel, sans `main`, avec un seul `h1` en `tabIndex={-1}`. Ses boutons, champs et pions sont ceux de `components/` ([composants.md](composants.md)), jamais des éléments écrits à la main. Ses styles vont dans un fichier `NomDeLaView.module.css` à côté d'elle (voir [Les styles d'un écran](#les-styles-dun-écran)).
5. **La route** : dans `app/routes.tsx`, sous la bonne mise en page, avec son titre dans `handle`, derrière `RequireAuthentication` si elle demande d'être connecté, et en `lazy` si l'écran est lourd.
6. **Les tests**, une couche à la fois : le ViewModel avec un faux repository injecté par `RepositoriesProvider`, la View avec un ViewModel simulé (`vi.mock`), la route dans `routes.test.tsx` (titre, `h1`, accès).

## Les styles d'un écran

Les styles **partagés** sont dans `theme/` : variables de la charte, styles globaux et composants (`.button`, `.field`, `.token`). Les styles **propres à un écran ou à une mise en page** sont dans un **CSS Module**, à côté de son fichier :

```
views/LoginView.tsx          views/LoginView.module.css
app/layout/AuthLayout.tsx    app/layout/AuthLayout.module.css
```

```tsx
import styles from './LoginView.module.css';
<form className={styles.form}>
```

- **Pourquoi un CSS Module** : Vite rend chaque nom de classe unique au fichier (`.form` devient `_form_x7f2a`). Deux écrans peuvent avoir une classe `.form` sans se gêner, et supprimer un écran supprime ses styles. Rien à installer ni à configurer : Vite le fait pour tout fichier en `.module.css`, et les tests reçoivent des noms de classes stables.
- **Les noms de classes sont en camelCase** (`.brandLogo`), pour s'écrire `styles.brandLogo` en TypeScript.
- **Uniquement les variables de la charte** : couleurs, tailles de texte, espacements (`var(--space-4)`), rayons. `themeTokens.test.ts` refuse une couleur écrite en dur dans **n'importe quel** fichier CSS de `src/`, sauf `tokens.css` où les couleurs sont définies.
- **Petit écran d'abord** : les styles de base visent 320 px de large (WCAG 1.4.10, sans défilement horizontal), et une requête `@media (min-width: 64rem)` ajoute la mise en page large. Une largeur en `rem` suit aussi le zoom : à 200 %, un écran de 1 440 px n'a plus que 720 px de large et affiche la version étroite.
- **Comparer à la maquette** : la maquette Figma de la connexion fait 1 440 × 900 px. On vérifie l'écran à cette taille, puis à 320 px, à 200 % de zoom et dans la palette « table de jeu ».
- **`Button` et `TextField`** acceptent une prop `className`, ajoutée à leurs propres classes : l'écran règle leur place (marge, largeur), jamais leur apparence, qui reste celle de la charte.
- **Les classes globales de mise en page**, dans `theme/components.css`, évitent de recopier les mêmes règles d'un module à l'autre :

  | Classe         | Rôle                                                                                                                       |
  | -------------- | -------------------------------------------------------------------------------------------------------------------------- |
  | `.page`        | Les marges intérieures d'un écran, plus grandes à partir de 64 rem.                                                        |
  | `.card`        | Un bloc encadré sur fond de surface. Un `.error-alert` dans une carte prend le fond de l'application, pour rester visible. |
  | `.stack`       | Des éléments les uns sous les autres, espacés par l'écart de la grille ; leurs marges sont mises à 0.                      |
  | `.note`        | Un texte secondaire, en petit et en couleur atténuée.                                                                      |
  | `.error-alert` | Le message d'erreur d'un formulaire ou d'un écran (`FormAlert`) : sa marge reste à l'écran.                                |
  | `.detail-list` | La liste de détails de `DetailList` (« Pseudo : … »).                                                                      |

  Un écran les combine avec son module : `className={`page ${styles.page}`}`. Une classe globale ne règle **jamais** une propriété que le module règle aussi : sinon le résultat dépendrait de l'ordre de chargement des fichiers CSS.

## Erreurs

- Un repository lève une `ApiError`, qui porte le `Problem` de l'API (RFC 9457).
- Le ViewModel la traduit en un **message pour l'interface**, en français. Le `detail` d'un `Problem` est un texte technique, en anglais : il n'est jamais affiché (ADR 0008).
- **Une mutation** (TanStack Query, `useMutation`) sert aux actions qui changent des données, comme la connexion : `useLogin` l'utilise, expose `isSubmitting` (son `isPending`) et invalide la session (`currentUserQueryKey`) après une connexion réussie. Une mutation n'est jamais réessayée d'elle-même.
- **La connexion** traduit les erreurs ainsi : 400 → un message sous chaque champ ; 401 → un seul message, « Adresse e-mail ou mot de passe incorrect. », qui ne dit pas lequel est faux (le contrat interdit de révéler si l'adresse existe) ; 429 → « Trop de tentatives, réessayez plus tard. » ; autre cas → « Connexion impossible pour le moment. Réessayez. ».
- **Le focus après un envoi en erreur** (WCAG 3.3.1) : le ViewModel décide **où** il va, la View le **déplace** avec `useRequestedFocus` (`components/`), puisque c'est elle qui tient les éléments. `useLogin` expose `focusRequest` : `{ target: 'email' | 'password' | 'form' }`, le premier champ en erreur, sinon le message du formulaire (`role="alert"`, `tabIndex={-1}`). C'est un nouvel objet à chaque échec et le même objet entre deux échecs : `useRequestedFocus` ne suit chaque demande qu'une fois et ne reprend donc jamais le focus pendant que l'utilisateur tape. Les prochains formulaires suivent le même modèle.
- **Rejoindre une campagne** traduit les erreurs ainsi. À la vérification : 400 → « Ce code n'a pas le bon format… », sous le champ, avec le format attendu et un exemple ; 404 → « Ce code est inconnu ou a expiré. Demande un nouveau lien à ton MJ. », sous le champ ; 429 → le message des tentatives ; autre cas → « Vérification impossible pour le moment. Réessaie. ». En rejoignant, l'aperçu reste affiché avec un message pour tout l'écran : 409 → « Tu fais déjà partie de cette campagne. », 404 → le message du code inconnu (le MJ a pu renouveler le code entre-temps), 429 → le message des tentatives, autre cas → « Impossible de rejoindre la campagne pour le moment. Réessaie. ». `useJoinCampaign` expose aussi `focusRequest` : le champ pour une erreur de code, sinon le message de l'écran.
- **Le profil** change le pseudo par `PATCH /users/me` (`UserRepository`, dont le mock partage l'état de la session). Le pseudo est vérifié avant l'envoi avec les règles de l'inscription ; un pseudo inchangé n'est pas envoyé (« Aucun changement à enregistrer. »). Erreurs : 400 et 409 `already_taken` → sous le champ (« Ce pseudo est déjà utilisé. ») ; 429 → le message des tentatives ; autre cas → « Enregistrement impossible pour le moment. Réessayez. ». Après la réussite, `useProfile` remplace l'utilisateur de la session dans le cache (`setQueryData` sur `currentUserQueryKey`, sans nouvelle requête : l'API a déjà renvoyé l'utilisateur à jour) et invalide la liste des campagnes, qui affiche le pseudo du MJ. « Pseudo enregistré. » est annoncé dans la région de statut de la page (`useRouteStatus`) et effacé dès que le pseudo est de nouveau modifié : une région de statut n'annonce pas deux fois de suite le même texte.
- **L'envoi d'un formulaire** est écrit une seule fois, dans `useFormMutation` : il vérifie les champs avant l'envoi (rien ne part tant qu'un champ est en erreur, et l'erreur de la réponse précédente est effacée), ignore un deuxième envoi pendant le premier, place les erreurs de champ d'un 400 ou d'un 409 sous leurs champs et donne `formError` et `focusRequest`. `useProfile` l'utilise directement ; `useLogin` et `useRegister` passent par `useAuthenticationForm`, qui ajoute ce qu'ils ont en commun : invalider la session après la réussite, puis aller à la page demandée (`getSafeReturnTo`). Les vérifications de champ partagées (`checkRequired`, `checkLength`, qui compte les caractères et non les unités UTF-16) sont dans `viewModels/fieldChecks.ts`.
- **Les fonctions communes aux formulaires** sont dans `viewModels/formErrors.ts`, pour ne pas les recopier d'un écran à l'autre. Chaque ViewModel donne la liste de ses champs, dans l'ordre de l'écran (`const LOGIN_FIELDS = ['email', 'password'] as const`), et ses propres messages (`{ fallback, byStatus: { 401: … } }`) : `fieldErrorsFrom` lit les erreurs de champ d'un 400 ou d'un 409, `formErrorFrom` choisit le message du formulaire (rien si les erreurs sont sous les champs, puis le message de l'écran, puis celui du 429, puis le message par défaut), `useFocusRequest` donne la demande de focus. `viewModels/returnTo.ts` (`getSafeReturnTo`) n'accepte qu'une adresse de l'application comme page où revenir : un lien piégé ne peut pas rediriger vers un autre site (redirection ouverte, OWASP).
- Une erreur de champ (`FieldError`) est traduite par `describeFieldError`, à partir de son code et de ses paramètres, puis passée au champ par sa prop `error` (voir [composants.md](composants.md#les-messages-derreur)).
- TanStack Query réessaie deux fois une erreur réseau ou serveur, mais jamais une erreur 4xx, qui ne se réglerait pas en réessayant (`src/app/queryClient.ts`).

## Accessibilité : les conventions en place

- Un seul `main` par page, fourni par la mise en page, et un seul `h1`, fourni par la View.
- Un lien d'évitement, premier élément focalisable de la page (WCAG 2.4.1).
- Un titre d'onglet par page (WCAG 2.4.2), et le focus sur le `h1` après chaque navigation, sauf au premier chargement (WCAG 2.4.3).
- Une région `role="status"` **toujours présente** dans le `main` annonce les chargements : les lecteurs d'écran n'annoncent pas toujours une région ajoutée avec son texte.
- Une erreur est affichée dans un `role="alert"`.
- **Un écran à étapes** (« Rejoindre une campagne ») déplace le focus au changement d'étape, sur le titre de la nouvelle étape (`h2` en `tabIndex={-1}`), ou sur le champ en revenant en arrière, et annonce le changement dans sa région `role="status"`. Le focus ne bouge pas à l'ouverture de l'écran, où c'est le `h1` qui le reçoit après une navigation.
- Le bouton « Réessayer » reste focalisable pendant la tentative (`aria-disabled` plutôt que `disabled`) ; après une tentative réussie, le focus va sur le titre de la page.

Ces conventions sont vérifiées par les tests des Views et des routes (`routes.test.tsx`, `documentTitle.test.tsx`). `accessibility.test.tsx` passe axe sur **chaque route**, dans les deux palettes, et vérifie l'ordre de tabulation : une nouvelle route s'ajoute à sa liste `ROUTES`. Les résultats et les vérifications manuelles sont dans [docs/accessibilite/](../accessibilite/README.md).

## Lancer et tester

```bash
pnpm --filter @lanterne/web dev    # http://localhost:5173, avec les données simulées
pnpm test                          # tous les tests du dépôt, dont ceux du web
pnpm --filter @lanterne/web test   # seulement ceux du web
```

Pour voir la redirection vers `/connexion`, mettre `VITE_MOCK_SESSION=anonymous` dans le `.env`, puis relancer le serveur de développement.

Les tests partagent leurs données et leurs rendus, pour qu'un changement de contrat ne se corrige qu'à un endroit :

| Fichier de `tests/`   | Contenu                                                                                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `fixtures.ts`         | Les données de test (`TEST_USER`, `TEST_INVITATION_PREVIEW`, `TEST_JOINED_CAMPAIGN`), `apiError(status, errors)`, `createTestQueryClient`, `createTestRepositories` et `signedOutAccount` (un visiteur qui se connecte). |
| `httpFixtures.ts`     | Le client d'API des tests des repositories `http`, `jsonResponse`, `stubFetch` et `rejectionOf`.                                                                                                                         |
| `renderViewModel.tsx` | `renderViewModel(useHook, { repositories, path, initialEntry })` : rend un ViewModel avec ses providers et un routeur en mémoire, et donne `currentPath()` et l'espion `invalidate`.                                     |
| `renderRoute.tsx`     | `renderRoute(adresse, options)` rend l'application à une adresse, `renderWithProviders(ui, options)` un élément avec les mêmes providers.                                                                                |

`setup.ts` démonte le rendu et retire les `vi.stubGlobal` après chaque test : un fichier de test n'a pas à le refaire.

## Limites connues et points à reprendre

- **La règle de l'ADR 0007** (le web n'importe jamais le point d'entrée des jets du moteur de règles) sera ajoutée au lint quand le moteur aura ses deux points d'entrée.
- **`vite.config.ts`** n'est pas vérifié par `tsc` (seulement par ESLint) : choix assumé pour un fichier de configuration de quelques lignes.
- **Focus en attente** : si l'utilisateur déplace lui-même le focus pendant que la page se charge, il le perd à l'apparition du `h1`. C'est invisible avec les données simulées, mais à corriger avant la P2, où le réseau allonge l'attente : annuler l'attente au premier déplacement du focus par l'utilisateur.
- **axe dans les tests** tourne dans jsdom, qui ne calcule aucun rendu : le **contraste n'y est pas vérifié**. Il l'est à partir des variables de la charte, et à la main dans un navigateur ([protocole](../accessibilite/README.md#2-vérifications-manuelles)).
- **`campaignId`** n'est pas encore lu par `GameMasterView`. Dès qu'il le sera, son ViewModel devra vérifier que c'est un UUID, et afficher la page introuvable sinon (ADR 0011).
- **Vue joueurs en direct** : la vue statique charge la scène et les cinq derniers jets publics avec le jeton d'affichage, sans cookie du MJ. Les mises à jour en temps réel restent à réaliser avec la gateway WebSocket (P2-09 et P2-17).

## Références

- [ADR 0007 - Le web dépend du moteur de règles, sans jamais faire autorité](../ADR/0007-web-depend-rules-engine.md)
- [ADR 0008 - Contrat d'API écrit en premier](../ADR/0008-contrat-api.md)
- [ADR 0011 - React Router pour le routing de l'application web](../ADR/0011-routeur-web.md)
- Schéma d'architecture MVVM : `docs/EpiQuest - Architecture MVVM.pdf`
- TanStack Query : https://tanstack.com/query/latest
- openapi-typescript et openapi-fetch : https://openapi-ts.dev
- React Router : https://reactrouter.com
- WCAG 2.2 : https://www.w3.org/TR/WCAG22/
- OWASP, redirections non validées : https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html
