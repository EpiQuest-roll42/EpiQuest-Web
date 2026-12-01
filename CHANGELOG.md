# Journal des modifications

Toutes les évolutions notables de Lanterne sont consignées dans ce fichier.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), et le projet respecte le [versionnage sémantique](https://semver.org/lang/fr/). La façon de publier une version est décrite dans [`CONTRIBUTING.md`](CONTRIBUTING.md#7-publier-une-version).

## [Non publié]

### Ajouté

- Monorepo pnpm et Turborepo : `apps/api`, `apps/web` et `packages/rules-engine` (#3).
- Configuration TypeScript partagée, ESLint, Prettier, commitlint et husky (#3).
- Docker Compose pour le développement local : PostgreSQL et Adminer, configurés par `.env` (#4).
- Documentation : README, guide de contribution, journal des décisions d'architecture (ADR 0001 à 0012), licence, code de conduite et ce journal des modifications.
- Mini charte graphique de Lanterne (`docs/charte-graphique.pdf`) : logo, palettes claire et « table de jeu » aux contrastes vérifiés (WCAG 2.2 AA), typographies Cinzel, Lora et Inter, composants de base (#8).
- Contrat d'API écrit en premier (ADR 0008) : paquet `packages/api-contract` avec `openapi.yaml`, vérifié par Redocly en CI : sections Auth (inscription, connexion web par cookie et mobile par jeton, déconnexion, mot de passe oublié), Utilisateurs, et Campagnes et invitations, Personnages (fiche, création guidée et actions de jeu), Dés, Cartes (brouillard, tuiles masquées côté serveur, initiative filtrée, jeton d'affichage de la vue joueurs), Données SRD (format d'action unique interprété par le moteur, attribution publique), Séances, Gabarits de zone, Rencontres, Combat assisté (actions proposées puis appliquées par le MJ, annulation, journal, effets actifs) et Gestion de campagne (notes, PNJ, lieux, quêtes, documents révélés), avec des vues distinctes selon le lecteur (#9).
- Application web : Vite, React et TanStack Query, architecture MVVM (Views, ViewModels, repositories) avec données simulées en P1 et client HTTP typé depuis le contrat, règles d'import vérifiées par le lint, premiers tests (Vitest, Testing Library) ; documentée dans `docs/technique/architecture-web.md` (#73).
- Routing de l'application web avec React Router 8 (ADR 0011) : routes de connexion, d'inscription, des campagnes, de la vue MJ, d'invitation, de la vue joueurs et page introuvable ; mises en page accessibles (lien d'évitement, un seul `main` par page, titre d'onglet par page, focus sur le titre après chaque navigation, région de statut toujours présente) ; routes protégées par la session, avec retour à l'adresse demandée après la connexion ; code d'invitation et jeton d'affichage lus dans le fragment de l'adresse, le jeton étant gardé en mémoire et retiré de l'adresse ; vue MJ et vue joueurs chargées à la demande ; vérification axe dans les tests (#74).
- Repository de session (`getCurrentUser`) et variable `VITE_MOCK_SESSION` pour simuler un visiteur connecté ou non (#74).
- Thème de l'application web (#75) : variables CSS de la charte graphique (palettes claire et « table de jeu », typographie en `rem`, échelle × 1,5 de l'écran partagé, espacements, focus, durée d'animation nulle avec `prefers-reduced-motion`), polices Inter et Lora hébergées par l'application, test qui recalcule les contrastes de la charte à partir des variables ; documenté dans `docs/technique/theme.md`. ADR 0012 sur les icônes Lucide.
- Guide « Par où commencer » (`docs/par-ou-commencer.md`) pour prendre le dépôt en main : parcours de lecture, ADR par thème, recherche dans le contrat d'API, pièges fréquents, vocabulaire.
- Vérifications d'accessibilité (#77) : axe sur chaque route dans les deux palettes, ordre de tabulation et absence de piège au clavier page par page, anneau de focus de la charte et aucun élément collant qui le cacherait vérifiés dans le CSS ; protocole des vérifications manuelles (clavier, zoom à 200 %, 320 px, lecteur d'écran) et ébauche de déclaration d'accessibilité dans `docs/accessibilite/`.
- Composants accessibles de la charte (#76) : bouton (variantes, bascule, icône seule avec nom accessible obligatoire, état « en cours » qui garde le focus), champ de texte (libellé visible, aide et erreur reliées, pas de placeholder), pion (camp lu à la forme, nom accessible complet, aucun PV pour une créature, sélection au clavier) ; traduction des codes d'erreur de champ ; documentés dans `docs/technique/composants.md`.
- Vue joueurs toujours en palette « table de jeu », avec le texte agrandi × 1,5 de l'écran partagé, quel que soit le choix enregistré sur l'ordinateur du MJ (#75).
- Choix de la palette par l'utilisateur (#75) : bouton « Palette table de jeu » dans l'en-tête, état porté par `aria-pressed` et une coche, choix enregistré dans le navigateur et appliqué avant le premier rendu ; sans choix, la palette suit le système, y compris quand il change.
- Vérification du formatage (Prettier) dans la CI.
- Spécification du format des règles (`docs/technique/format-des-regles.md`) et mentions des ressources tierces (`THIRD_PARTY_NOTICES.md`).
- Spécification de la notation des dés (`docs/technique/notation-des-des.md`) : grammaire, limites contre le déni de service, erreurs avec position, probabilités.

- Écran de connexion (#91), d'après la maquette : panneau de marque commun aux écrans d'accès (`AuthLayout`), champs avec `autoComplete`, vérification des champs vides, envoi par une mutation TanStack Query (`useLogin`), erreurs 400, 401 et 429 traduites, focus sur le premier champ en erreur ou sur le message d'erreur, session invalidée puis retour à la page demandée ; `TextField` accepte une `ref` ; connexion par `AuthRepository`, désormais branché dans `Repositories` : implémentation `http` de `login`, `register` et `logout` (`POST /auth/login`, `/auth/register`, `/auth/logout`), et connexion simulée sur l'état partagé avec la session (compte de démonstration, 400, 401 identique, 429). `SessionRepository` ne garde que `getCurrentUser`.
- Écran d'inscription (#92), d'après la maquette : pseudo, adresse, mot de passe et confirmation, avec les règles du contrat affichées sous chaque champ avant toute erreur ; vérification avant l'envoi des champs vides, des longueurs du contrat (comptées en caractères), du format du pseudo (lettres sans accent, chiffres et _) et de la confirmation, jamais envoyée ; jauge de robustesse et conseils (majuscule et chiffre, caractère spécial) qui conseillent sans bloquer, comme l'API ; erreurs 400 et 409 sous les champs, focus sur le premier champ en erreur, session ouverte puis retour à la page demandée (`useRegister`) ; `TextField` accepte `describedBy`.

### Modifié

- Bouton de palette (#75) : une icône soleil ou lune (`ThemeToggle`) remplace le bouton texte de l'en-tête, et apparaît aussi en bas à droite des écrans de connexion et d'inscription ; une seule palette, partagée par `ThemePreferenceLayout`, garde le choix d'une mise en page à l'autre, et `data-theme` n'est plus retiré en quittant une page.
- Composants de la charte : champs et boutons de 48 px de haut (`--control-height`), coins `--radius-medium`, libellé de champ en 14 px (`--font-size-label`), comme dans la charte et la maquette de connexion.
- Application web : l'erreur des repositories devient `ApiError`, commune à tous, et les repositories HTTP partagent un seul client ; le lint interdit aux Views d'importer `react-router` (#74).
