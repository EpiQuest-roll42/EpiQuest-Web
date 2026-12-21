# Journal des décisions d'architecture (ADR)

Chaque décision technique structurante est consignée dans une fiche courte : contexte, options, décision, conséquences. Une décision n'est jamais modifiée après acceptation : si elle change, une nouvelle ADR la remplace et l'ancienne passe au statut « remplacé ».

Pour en ajouter une : copier `0000-modele.md`, prendre le numéro suivant, l'ouvrir en PR et la faire relire par l'équipe.

| N°                                         | Décision                                                        | Statut  |
| ------------------------------------------ | --------------------------------------------------------------- | ------- |
| [0001](0001-monorepo-turborepo.md)         | Monorepo avec pnpm workspaces et Turborepo                      | Accepté |
| [0002](0002-orm-typeorm.md)                | TypeORM pour l'accès à PostgreSQL                               | Accepté |
| [0003](0003-mobile-android.md)             | Android comme plateforme mobile cible                           | Accepté |
| [0004](0004-hebergement-ovh.md)            | Déploiement continu sur un VPS OVHcloud avec Docker             | Accepté |
| [0005](0005-source-srd.md)                 | SRD 5.1, importé depuis la D&D 5e API                           | Accepté |
| [0006](0006-deux-depots.md)                | Deux dépôts : EpiQuest-Web et EpiQuest-Mobile                   | Accepté |
| [0007](0007-web-depend-rules-engine.md)    | Le web dépend du moteur de règles, sans jamais faire autorité   | Accepté |
| [0008](0008-contrat-api.md)                | Contrat d'API écrit en premier                                  | Proposé |
| [0009](0009-unites-srd.md)                 | Unités métriques, conversion et attribution du SRD              | Proposé |
| [0010](0010-evenements-temps-reel.md)      | Événements temps réel (WebSocket)                               | Proposé |
| [0011](0011-routeur-web.md)                | React Router pour le routing de l'application web               | Proposé |
| [0012](0012-icones-lucide.md)              | Lucide pour les icônes                                          | Proposé |
| [0013](0013-des-3d-threejs.md)             | three.js pour l'animation des dés en 3D                         | Proposé |
| [0014](0014-carte-react-konva.md)          | react-konva pour afficher et manipuler la carte                 | Accepté |
| [0015](0015-deplacement-des-pions.md)      | Déplacement des pions : le MJ glisse, clique ou vise au clavier | Accepté |
| [0016](0016-murs-et-portes-a-la-souris.md) | Murs et portes : tracés à la souris sur les coins de la grille  | Proposé |
| [0017](0017-sessions-et-hachage.md)        | Sessions opaques en base et mots de passe hachés avec Argon2id  | Proposé |

Ce journal couvre les décisions qui concernent tout le projet, y compris le mobile. Les décisions propres à l'application Flutter sont consignées dans `docs/adr/` du repo EpiQuest-Mobile.
