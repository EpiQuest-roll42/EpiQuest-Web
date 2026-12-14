# Schéma des entités

Ce document présente le modèle conceptuel de Lanterne, ses relations, ses contraintes métier et les
champs principaux. Il complète le sujet [`EpiQuest_FR.pdf`](../EpiQuest_FR.pdf).

Ce schéma **n'est pas le schéma SQL final** : l'API et ses migrations TypeORM sont prévues en P2.
Les noms et formes des données échangées sont ceux de [`openapi.yaml`](../../packages/api-contract/openapi.yaml),
qui reste la référence en cas d'écart. Les champs imbriqués (effets, caractéristiques, géométrie,
actions) sont définis en détail dans le contrat et, pour les règles, dans le [format des règles](format-des-regles.md).

## Diagramme conceptuel

```mermaid
erDiagram
    USER ||--o{ CAMPAIGN_MEMBER : "participe"
    CAMPAIGN ||--o{ CAMPAIGN_MEMBER : "regroupe"
    CAMPAIGN ||--|| INVITATION : "code actif"
    USER ||--o{ CHARACTER : "possede"
    CAMPAIGN o|--o{ CHARACTER : "contexte optionnel"
    CHARACTER o|--o| CAMPAIGN_MEMBER : "personnage choisi"

    SPECIES o|--o{ CHARACTER : "choisie"
    CHARACTER_CLASS o|--o{ CHARACTER : "choisie"
    CHARACTER_CLASS }o--o{ SPELL : "peut lancer"
    CHARACTER ||--o{ INVENTORY_ENTRY : "possede"
    ITEM o|--o{ INVENTORY_ENTRY : "reference SRD"
    CONDITION o|--o{ ACTIVE_EFFECT : "etat SRD applique"

    CAMPAIGN ||--o{ MAP : "contient"
    MAP ||--o{ TOKEN : "positionne"
    CHARACTER o|--o{ TOKEN : "pion de personnage"
    MONSTER o|--o{ TOKEN : "modele de creature"
    CHARACTER o|--o{ ACTIVE_EFFECT : "porte si personnage"
    TOKEN o|--o{ ACTIVE_EFFECT : "porte si creature"

    CAMPAIGN ||--o{ ENCOUNTER : "prepare"
    MAP o|--o{ ENCOUNTER : "carte cible"
    ENCOUNTER ||--o{ ENCOUNTER_CREATURE : "composee de"
    MONSTER ||--o{ ENCOUNTER_CREATURE : "modele SRD"

    CAMPAIGN ||--o{ SESSION : "organise"
    CAMPAIGN ||--o{ COMBAT : "contient"
    MAP ||--o{ COMBAT : "se deroule sur"
    SESSION o|--o{ COMBAT : "session optionnelle"
    COMBAT ||--o{ COMBATANT : "ordonne"
    TOKEN ||--o{ COMBATANT : "represente"

    USER ||--o{ ROLL : "lance"
    CHARACTER o|--o{ ROLL : "contexte optionnel"
    CAMPAIGN o|--o{ ROLL : "contexte optionnel"
    SESSION o|--o{ ROLL : "contexte optionnel"
```

Le diagramme montre les liens conceptuels, pas les clés étrangères ni la stratégie de stockage
choisie. `CAMPAIGN_MEMBER`, `INVENTORY_ENTRY` et `ENCOUNTER_CREATURE` sont des associations porteuses
de données. `INVITATION` représente le code actif d'une campagne ; son renouvellement invalide
l'ancien. `ACTIVE_EFFECT` est porté par le personnage ou, pour une créature, par son pion — un seul
sujet, jamais le combat. Les données SRD (`SPECIES`, `CHARACTER_CLASS`, `SPELL`, `ITEM`, `MONSTER`,
`CONDITION`) sont un catalogue en lecture seule, partagé entre campagnes ; elles ne sont pas créées
par les joueurs.

Le calque est un concept porté par les éléments de carte, et non une entité autonome dans le contrat :
les décors ont un calque `decor` ou `gm`, les pions `tokens` ou `gm`. Le calque MJ n'est jamais
transmis à la vue joueurs.

## Données de référence SRD et données de campagne

Le catalogue SRD est partagé par toutes les campagnes et en lecture seule pendant une partie. Il
décrit les règles de référence ; il ne contient ni personnage créé, ni quantité possédée, ni état
courant d'une créature. Les ressources utilisateur ne copient pas les blocs de règles : elles
conservent des références `RuleRef` (identifiant `RuleId` et nom) et leurs propres valeurs d'instance.

| Donnée de référence           | Portée et rôle                                                                                                                         | Références depuis les données de campagne                                                                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Espèce (`Species`)**        | Profil SRD partagé : taille, vitesse, traits, bonus et choix.                                                                          | `Character.species` ; ses bonus et choix alimentent les valeurs propres du personnage.                                                                                   |
| **Classe (`CharacterClass`)** | Progression SRD : dé de vie, maîtrises, niveaux, capacités et sous-classes.                                                            | `Character.class` et `Character.subclass` ; le personnage conserve son niveau et ses choix.                                                                              |
| **Sort (`Spell`)**            | Règle partagée avec actions, composantes et automatisation. La liste `classes` établit le lien plusieurs-à-plusieurs avec les classes. | `Character.spellcasting.spells` référence les sorts choisis ; la classe ne possède pas une copie de chaque sort.                                                         |
| **Objet (`Item`)**            | Définition SRD par catégorie (arme, armure, équipement, outil, paquetage ou objet magique).                                            | `InventoryEntry.item` référence un objet SRD ; quantité, équipement et charge sont propres à l'entrée d'inventaire.                                                      |
| **Monstre (`Monster`)**       | Bloc de statistiques et actions SRD, partagé et non modifié pendant la partie.                                                         | Une entrée de rencontre et un pion de créature référencent le monstre ; nom affiché, position, PV courants, effets et visibilité appartiennent à l'instance de campagne. |
| **État (`Condition`)**        | Définition SRD des effets mécaniques d'un état.                                                                                        | `ActiveEffect` porte l'effet appliqué, sa durée, sa source et sa visibilité sur un personnage ou un pion.                                                                |

Les principales données propres à une campagne sont `Character`, `InventoryEntry`,
`EncounterCreature`, `Token`, `ActiveEffect`, `Combatant` et `Roll`. Elles peuvent référencer le
catalogue, mais leur progression ou leur état ne modifie jamais la règle de référence.

- Un personnage référence son espèce et sa classe ; ses caractéristiques, son niveau, ses PV, ses
  choix de sorts et son inventaire sont des données de personnage. `rulesetVersion` indique la
  version des règles utilisée pour sa fiche.
- Une entrée d'inventaire est soit une référence SRD, soit un objet personnalisé identifié par
  `customName` (`AddInventoryItemInput` distingue ces deux formes). Un objet personnalisé de
  l'inventaire n'est pas une nouvelle règle ni un objet magique interprété par le moteur.
- Une rencontre prépare des instances en nombre (`EncounterCreature.count`) à partir de références
  aux monstres. Le placement crée des pions ; les PV courants et la visibilité appartiennent aux
  pions, tandis que le bloc SRD du monstre reste partagé.
- Le nom de sort, d'objet ou de monstre reste une donnée de référence ; aucun comportement n'est
  choisi par une condition portant sur ce nom. Les règles sont décrites par le format structuré et
  interprétées par le moteur.

Les `RuleId` sont des identifiants de données de règles, distincts des UUID des ressources de
campagne. Un `RuleId` est unique pour un type de donnée donné ; une `RuleRef` n'embarque pas le bloc
complet. Le format d'import, les contraintes détaillées et les unités métriques sont décrits dans le
[format des règles](format-des-regles.md), l'[ADR 0005](../ADR/0005-source-srd.md) et
l'[ADR 0009](../ADR/0009-unites-srd.md). Le contenu utilisé reste limité au SRD 5.1 sous licence
CC BY 4.0.

## Relations et contraintes

### Identités, campagnes et personnages

- Une campagne regroupe des membres via `CAMPAIGN_MEMBER`. La paire `(campaignId, userId)` est unique.
- Chaque membre a un rôle `gm` ou `player`. Une campagne a un MJ ; seul le MJ peut gérer les
  invitations et les ressources privées de la campagne.
- Un membre joueur peut associer au plus un personnage à cette campagne. Le personnage choisi doit
  appartenir à ce membre et être associé à la même campagne. Le MJ n'a pas de personnage joueur
  associé par défaut.
- Un personnage a un propriétaire unique. Il peut être créé hors campagne ; `campaign` est alors
  nul. Il peut être en brouillon (`draft`) pendant sa création ou actif (`active`).
- L'espèce, la classe, la sous-classe et l'historique sont des références au catalogue de règles.
  Les choix requis peuvent être absents tant que le personnage est en brouillon.
- Le nom d'utilisateur fait de 3 à 20 caractères (`A-Z`, `a-z`, chiffres et `_`) et son unicité est
  insensible à la casse. Les mots de passe ne sont jamais stockés en clair ni exposés par l'API.
- Un code d'invitation est unique, aléatoire et réservé au MJ. Il n'est pas inclus dans la vue joueur.

### Règles SRD et inventaire

- Les identifiants des données SRD sont des `RuleId`, distincts des UUID des ressources utilisateur.
  Une référence `RuleRef` contient l'identifiant et le nom affiché, pas une copie de la règle.
- Une classe peut référencer plusieurs sorts et un sort peut être associé à plusieurs classes.
- Un objet d'inventaire référence un objet SRD ou, pour une entrée personnalisée, un nom saisi.
  La quantité est au moins 1 ; poids et distances sont exprimés en kg et en mètres.
- Un objet SRD possède exactement une catégorie : arme, armure, équipement, outil, paquetage ou
  objet magique. Les champs spécifiques dépendent de cette catégorie.
- Les données de règles sont limitées au SRD 5.1 sous CC BY 4.0 et sont décrites en données
  structurées, jamais par une logique spéciale liée au nom d'un sort ou d'un monstre. Voir
  [ADR 0005](../ADR/0005-source-srd.md) et le [format des règles](format-des-regles.md).

### Cartes, pions et rencontres

- Une carte appartient à une campagne. Les coordonnées des éléments sont dans les limites de sa
  grille ; une case mesure 1,5 m.
- Un pion représente soit un personnage, soit une créature. Un pion de créature lie une instance de
  monstre à une position et à un état de partie ; il ne modifie pas le bloc SRD du monstre.
- Une rencontre appartient à une campagne et peut cibler une carte de cette même campagne. Ses
  entrées de créature référencent les monstres SRD ; `count` vaut de 1 à 20 et, si des cases de
  placement sont fournies, leur nombre correspond à `count`. `partyLevels` peut fixer le groupe pour
  le calcul ; à `null`, les personnages actifs de la campagne sont utilisés. La difficulté est
  calculée, pas saisie comme donnée faisant autorité.
- Le brouillard et la visibilité déterminent ce qui est sérialisé pour chaque lecteur. Une zone
  cachée ne doit pas être envoyée puis masquée par l'interface.

### Combats et jets

- Un combat appartient à une campagne, se déroule sur une carte et peut être associé à une séance.
  Il contient des combattants ordonnés par initiative ; chaque combattant référence un pion, qui
  permet de retrouver son personnage ou son monstre. Une campagne ne peut avoir qu'un combat actif.
- Les effets en cours sont portés par le personnage ou le pion, pas par le combattant. Leur durée,
  leur source et leur visibilité sont conservées avec l'effet ; ils peuvent survivre à la fin du
  combat.
- Un jet officiel est calculé par le serveur. Il conserve son expression, son résultat, son contexte,
  son lanceur et sa visibilité. Il peut référencer une campagne, un personnage et une séance ; les
  règles de rattachement et de projection sont détaillées dans la section « Jets de dés ».
- Un jet personnel, hors campagne, est toujours `private` et n'est pas enregistré : son identifiant
  est nul. Aucun identifiant séquentiel ne doit révéler l'existence de jets cachés.

### Contraintes transverses

- **Identifiants et références** : les ressources de campagne utilisent des UUID ; le catalogue SRD
  utilise des `RuleId`. Une `RuleRef` identifie une règle sans en recopier le bloc.
- **Propriété et périmètre** : les rôles d'une campagne et la propriété d'un personnage déterminent
  les actions autorisées. Le serveur valide les rattachements dans le contexte de la campagne ; un
  personnage peut toutefois exister hors campagne.
- **Autorité du serveur** : le client transmet des intentions ; le serveur valide les actions et
  calcule les jets, les statistiques dérivées et la difficulté des rencontres. Un résultat calculé
  côté client n'est pas une donnée faisant autorité ([ADR 0008](../ADR/0008-contrat-api.md)).
- **Projection par destinataire** : les routes qui exposent des données de partie et les événements
  appliquent une vue adaptée au MJ, au propriétaire ou aux joueurs. Les données cachées sont exclues
  côté serveur, jamais envoyées pour être masquées par le client
  ([ADR 0010](../ADR/0010-evenements-temps-reel.md)).

### Projection par lecteur

Les formes de réponse ne sont pas interchangeables : elles sont une contrainte de sécurité du
modèle, pas une préférence d'affichage.

- Les fiches de personnage ont des vues `owner`, `gm` et `party`. Les notes du joueur existent
  uniquement dans la vue `owner` ; la vue `party` ne reçoit que l'identité, les PV et les états
  visibles.
- La carte a des vues `gm` et `party`. La vue joueurs exclut le calque MJ, les créatures cachées,
  les liens vers les monstres, les PV exacts des créatures et les identifiants qui révéleraient des
  éléments cachés.
- Les rencontres sont réservées au MJ. Les joueurs découvrent le combat via la scène et une
  projection d'initiative distincte, jamais en recevant `CombatGm`.
- Les joueurs ne reçoivent qu'un état qualitatif de santé d'une créature (`unharmed`, `wounded`,
  `down`), jamais ses PV exacts. Les jets, effets, documents et événements suivent la même règle.
- Les vues et événements joueurs sont produits côté serveur avec des schémas distincts ; ne jamais
  envoyer un objet complet en comptant sur le client pour en retirer les champs privés. Voir
  [ADR 0008](../ADR/0008-contrat-api.md) et [ADR 0010](../ADR/0010-evenements-temps-reel.md).

## Dictionnaire des champs

Les champs ci-dessous décrivent les données du domaine et leurs références conceptuelles. Les champs
marqués « calculé » sont produits par le serveur ou déduits du contexte. `id` désigne un UUID pour
les ressources de campagne et un `RuleId` pour les données du catalogue SRD.

| Entité                                         | Champs et signification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Utilisateur (`USER`)**                       | `id` : identifiant ; `username` : nom public unique ; `email` : adresse de connexion ; `passwordHash` : empreinte sécurisée, jamais renvoyée par l'API ; `createdAt` : date de création. La vue publique n'expose que `id` et `username`.                                                                                                                                                                                                                                                                                                                          |
| **Campagne (`CAMPAIGN`)**                      | `id` ; `name` (3–60 caractères) ; `description` (facultative, 2 000 caractères max.) ; `createdAt`, `updatedAt`. `gm`, `playerCount` et `myRole` sont des données de réponse calculées selon le lecteur, pas nécessairement des colonnes.                                                                                                                                                                                                                                                                                                                          |
| **Membre (`CAMPAIGN_MEMBER`)**                 | `campaignId`, `userId` : références composant la clé logique unique ; `role` : `gm` ou `player` ; `characterId` : personnage choisi, facultatif ; `joinedAt` : date d'arrivée.                                                                                                                                                                                                                                                                                                                                                                                     |
| **Invitation (`INVITATION`)**                  | `campaignId` ; `code` : code aléatoire au format `XXXXX-XXXXX` ; `createdAt` ; `url` : lien de partage construit par le serveur. L'API ne l'inclut que dans la vue MJ.                                                                                                                                                                                                                                                                                                                                                                                             |
| **Personnage (`CHARACTER`)**                   | `id`, `name`, `status`, `level`, `owner`, `campaign` ; `species`, `class`, `subclass`, `background` ; `abilities`, `proficiencyBonus`, `armorClass`, `initiative`, `speed`, `passivePerception` ; `hitPoints`, `hitDice`, `deathSaves`, `savingThrows`, `skills`, `proficiencies` ; `features`, `spellcasting`, `inventory`, `currency`, `carryWeight`, `effects` ; `creation`, `rulesetVersion`, `createdAt`, `updatedAt`. Les statistiques dérivées sont calculées côté serveur. Les notes personnelles sont un champ distinct de la vue propriétaire seulement. |
| **Espèce (`SPECIES`)**                         | `id`, `name`, `family`, `size`, `speedMeters`, `abilityBonuses`, `traits`, `languages`, `choiceGroups`.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Classe (`CHARACTER_CLASS`)**                 | `id`, `name`, `hitDie`, `primaryAbilities`, `savingThrows`, `proficiencies`, `choiceGroups`, `spellcasting`, `levels`, `subclasses`. Les progressions et capacités sont des données structurées du SRD.                                                                                                                                                                                                                                                                                                                                                            |
| **Sort (`SPELL`)**                             | `id`, `name`, `level`, `school`, `components`, `ritual`, `classes`, `actions`, `automation`, `description`. `level = 0` désigne un sort mineur.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Objet (`ITEM`)**                             | Champs communs : `id`, `name`, `costCp`, `weightKg`, `description`, `category`. Le type discriminant précise les champs d'arme, armure, équipement, outil, paquetage ou objet magique.                                                                                                                                                                                                                                                                                                                                                                             |
| **Entrée d'inventaire (`INVENTORY_ENTRY`)**    | `id`, `characterId`, `item` facultatif, `customName` facultatif, `quantity`, `equipped`, `weight`. Une entrée décrit un objet SRD ou un objet personnalisé, pas les deux.                                                                                                                                                                                                                                                                                                                                                                                          |
| **Monstre (`MONSTER`)**                        | `id`, `name`, `size`, `type`, `challengeRating`, `xp`, `armorClass`, `hitPointsAverage` ; puis `subtype`, `alignment`, `armorClassSource`, `hitDice`, `speeds`, `abilities`, `savingThrows`, `skills`, `damageVulnerabilities`, `damageResistances`, `damageImmunities`, `conditionImmunities`, `senses`, `languages`, `proficiencyBonus`, `traits`, `actions`, `multiattack`, `reactions`, `legendary`, `spellcasting`, `automation`, `description`. Les valeurs du bloc de statistiques sont fixes.                                                              |
| **Carte (`MAP`)**                              | `id`, `campaignId`, `name`, `grid`, `background`, `walls`, `doors`, `areas`, `decor`, `tokens`, `fog`, `templates`, `autoReveal`, `revealAll`, `geometryVersion` ; le résumé de carte inclut aussi `active` et `updatedAt`. Les éléments sont filtrés selon la vue `gm` ou `party`.                                                                                                                                                                                                                                                                                |
| **Calque (`MAP_LAYER`)**                       | Concept représenté par une valeur d'énumération sur les éléments de carte, pas une table autonome : `decor`/`gm` pour les décors et `tokens`/`gm` pour les pions. `gm` indique une donnée réservée au MJ.                                                                                                                                                                                                                                                                                                                                                          |
| **Pion (`TOKEN`)**                             | `id`, `mapId`, `kind`, `cell`, `layer` ; le pion personnage référence `characterId`. Le pion créature référence `monster`, et porte `displayName`, `hitPoints`, `effects`, `hidden`. Ces derniers champs MJ sont absents de la projection joueur, qui a `healthState` et les seuls effets visibles.                                                                                                                                                                                                                                                                |
| **Effet actif (`ACTIVE_EFFECT`)**              | `id`, `effect` (`AppliedEffect`), `source` nullable (`action` ou `combatant`), `remainingRounds` nullable (sans expiration automatique si nul) et `hiddenFromPlayers`. Porté par un personnage ou, pour une créature, son pion ; une condition SRD appliquée référence `Condition`. L'effet peut survivre à la fin du combat.                                                                                                                                                                                                                                      |
| **Rencontre (`ENCOUNTER`)**                    | `id`, `campaignId`, `name`, `mapId` facultatif, `creatures`, `partyLevels` facultatif, `difficulty` calculée, `placedAt` facultatif. Chaque entrée de `creatures` contient `monster`, `count`, `displayName`, `hidden` et `cells` facultatif.                                                                                                                                                                                                                                                                                                                      |
| **Entrée de rencontre (`ENCOUNTER_CREATURE`)** | `monster`, `count` (1–20), `displayName` facultatif, `hidden`, `cells` facultatif. C'est une ligne de préparation, pas un pion déjà placé.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Combat (`COMBAT`)**                          | `id`, `campaignId`, `mapId`, `sessionId` facultatif, `status` (`active` ou `ended`), `round`, `currentTurn`, `combatants`.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Combattant (`COMBATANT`)**                   | `id`, `tokenId`, `kind`, `initiative`, `initiativeRollId` facultatif, `hidden`, `seenByParty`, `concentration`, `reactionUsed`, `removed`. Les effets restent sur le personnage ou le pion.                                                                                                                                                                                                                                                                                                                                                                        |
| **Jet (`ROLL`)**                               | `id`, `expression` normalisée, `advantage`, `terms` (dés et constantes détaillés), `total`, `capped`, `visibility`, `roller`, `character` facultatif, `campaignId` et `sessionId` facultatifs, `context` nullable (`type`, `ref`), `createdAt`. Le serveur calcule le résultat ; un jet personnel non persisté a `id = null`.                                                                                                                                                                                                                                      |
| **Séance (`SESSION`)**                         | `id`, `campaignId`, `number`, `startedAt`, `endedAt` facultatif. Une séance ouverte a `endedAt = null`.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

### Cartes, calques et pions

Une carte appartient à une campagne. La scène expose zéro ou une carte active dans `activeMap`.
Dans le contrat, murs, portes, zones, décors, pions, brouillard et gabarits sont des collections de
la vue de carte ; le schéma conceptuel ne présume pas de leur stockage SQL.

- **Carte (`MapGmView`)** : `id`, `name` (1–60 caractères), `grid`, `background`, `walls`, `doors`,
  `areas`, `decor`, `tokens`, `fog`, `templates`, `autoReveal`, `revealAll`, `geometryVersion`. Le résumé ajoute
  `active` et `updatedAt`. `MapPartyView` n'expose pas `autoReveal`, `revealAll` ni
  `geometryVersion`.
- **Grille (`GridSpec`)** : `type` (`square` ou `hex`), `cols`, `rows` (1–100) et
  `cellSizeMeters` (fixé à 1,5 m). Une `Cell` a `col` et `row` de 0 à 99 ; un `Vertex` de mur ou de
  porte a `x` et `y` de 0 à 100. Murs et portes ne sont définis que sur une grille carrée.
- **Fond (`MapBackground`)** : `tileSize` (512 px), `cellPixels` (64 px), `tilesX` et `tilesY`
  (1–13). La projection joueurs ajoute `tiles` : coordonnées `x`, `y` et `mask` pour les tuiles
  qui ne sont pas entièrement cachées.
- **Mur (`WallGm` / `WallParty`)** : côté MJ, `id`, `from`, `to` ; côté joueurs, seulement `from`,
  `to`.
- **Porte (`DoorGm` / `DoorParty`)** : côté MJ, `id`, `from`, `to`, `state` (`open` ou `closed`) et
  `secret`. Côté joueurs, `from`, `to` et le dernier `state` connu ; une porte secrète est projetée
  comme un mur.
- **Zone (`AreaGm` / `AreaParty`)** : côté MJ, `id`, `name` (1–60 caractères), `cells`, `public`. Côté joueurs, l'`id`,
  le `name` et les seules cases `cells` visibles ou explorées ; seules les zones publiques dont
  l'intersection n'est pas vide sont envoyées.
- **Décor (`DecorGm` / `DecorParty`)** : côté MJ, `id`, `kind` (clé de catalogue, 64 caractères max.),
  `cell`, `rotation` (0°, 90°, 180° ou 270°), `layer`. Côté joueurs, `kind`, `cell`, `rotation`
  seulement ; seuls les décors du calque `decor` sur les cases
  visibles ou explorées sont transmis.
- **Calque** : valeur portée par un décor ou un pion, pas une entité autonome. Le calque `gm`
  n'est jamais transmis aux joueurs ; les calques MJ et publics ont des énumérations distinctes
  (`decor`/`gm` pour les décors, `tokens`/`gm` pour les pions).
- **Pion personnage (`CharacterTokenGm` / `CharacterTokenParty`)** : côté MJ, `id`, `cell`, `layer`,
  `characterId`. Côté joueurs, `id`, `cell`, `characterId`, `name`, `hitPoints`, `conditions` visibles.
- **Pion créature (`CreatureTokenGm` / `CreatureTokenParty`)** : côté MJ, `id`, `cell`, `layer`,
  `monster`, `displayName` (1–40 caractères), `hitPoints`, `effects`, `hidden`. Côté joueurs, `id`, `cell`,
  `displayName`, `healthState`, `conditions` visibles ; `monster`, les PV exacts, `effects` complets,
  `hidden` et `layer` sont absents.
- **Brouillard (`FogGm` / `FogParty`)** : côté MJ, `visible`, `explored`, `manualReveals`,
  `manualHides`. Côté joueurs, `visible` et `explored` seulement.
- **Gabarit (`MapTemplateGm` / `MapTemplateParty`)** : côté MJ, `id`, `area`, `label`, `public`,
  `affectedCells` calculées. Côté joueurs, gabarits publics seulement, avec `area` et `label`
  (60 caractères max.) ;
  aucun identifiant ni `affectedCells`.

#### Règles de visibilité de la carte

La projection `MapPartyView` est une forme de données distincte de `MapGmView` ; les éléments
cachés ne sont pas envoyés pour être masqués par le client.

- La vue joueurs conserve les champs communs nécessaires (`id`, `name`, `grid`) et reçoit les
  éléments des cases visibles ou explorées. Le fond ne fournit que les tuiles non entièrement
  cachées, avec un masque ; les cases cachées ne sont pas envoyées.
- Les murs et portes ne révèlent pas leurs identifiants. Les portes secrètes deviennent des murs ;
  pour une porte en case explorée, l'état transmis reste le dernier état observé, pas l'état courant.
- Les zones sont filtrées par `public` et découpées sur les cases visibles ou explorées. Les décors
  du calque `gm` sont exclus. Les zones publiques et les pions visibles conservent les identifiants
  prévus par leur schéma : les identifiants ne sont donc pas supprimés uniformément.
- Un pion de créature n'est transmis que s'il est sur une case visible et n'est pas caché. Sa
  projection ne contient ni lien vers le monstre SRD ni PV exacts ; elle ne fournit que son nom
  d'affichage, son état qualitatif (`unharmed`, `wounded`, `down`) et les effets visibles.
- Les personnages gardent leurs propres PV exacts dans la vue joueurs. Les effets marqués
  `hiddenFromPlayers` restent exclus. Le `hidden` d'une créature, les listes de révélations
  manuelles et les gabarits privés sont réservés au MJ.
- Les mêmes règles de projection s'appliquent aux événements WebSocket de carte ; voir
  [ADR 0010](../ADR/0010-evenements-temps-reel.md).

### Rencontres et combats

#### Rencontre préparée

- **Rencontre (`Encounter`)** : `id`, `name` (1–60 caractères), `mapId` facultatif, `creatures`,
  `partyLevels` facultatif, `difficulty` calculée et `placedAt` nullable. Elle appartient à une
  campagne et n'est visible que du MJ.
- **Entrée (`EncounterCreature`)** : `monster` (référence SRD), `count` (1–20), `displayName`
  facultatif, `hidden` et `cells` nullable. Si `cells` est fourni, il contient exactement une case
  par créature de `count`. La création accepte jusqu'à 50 entrées ; `partyLevels` accepte jusqu'à
  10 niveaux entre 1 et 20.
- `mapId` doit désigner une carte de la même campagne, sinon le serveur répond 404. `partyLevels`
  nul signifie que les niveaux des personnages actifs de la campagne servent au calcul.
- **Difficulté (`EncounterDifficulty`)** : résultat en lecture seule avec `rating`, `totalXp`,
  `adjustedXp`, `thresholds` et `partySize`. Les seuils de difficulté sont produits par le moteur,
  pas saisis comme résultat d'autorité.
- Le placement de la préparation sur une carte crée des pions (`PlacedEncounter.tokens`). Une
  entrée de rencontre reste la préparation ; ses pions portent ensuite les positions, PV courants,
  effets et masquage propres aux instances.

#### Combat en cours

- **Combat (`CombatGm`)** : `id`, `campaignId`, `mapId`, `sessionId` nullable, `status` (`active` ou
  `ended`), `round` (à partir de 1), `currentTurn` nullable et `combatants` dans l'ordre d'initiative.
  Une campagne ne peut avoir qu'un combat actif.
- **Combattant (`CombatantGm`)** : `id`, `tokenId`, `kind` (`character` ou `creature`), `initiative`,
  `initiativeRollId` nullable, `hidden`, `seenByParty`, `concentration`, `reactionUsed` et `removed`.
  `currentTurn` référence un identifiant de combattant ; le combattant référence un pion. Le lien
  vers le personnage ou le monstre passe donc par `Token`, pas par une relation directe du combattant.
- `hidden` est repris du pion ; `seenByParty` mémorise si une créature a déjà été vue pendant le
  combat. `removed` conserve le combattant dans les données MJ et le journal, mais le retire de
  l'initiative joueurs.
- Au démarrage, `tokenIds` peut sélectionner les pions (maximum 100). S'il est absent, tous les
  pions du calque `tokens` entrent dans le combat, y compris les créatures cachées ; les pions du
  calque `gm` n'y entrent jamais. L'initiative manquante est lancée par le serveur. Il n'y a qu'un
  combat actif par campagne.
- L'initiative d'un personnage peut référencer son jet avec `initiativeRollId`. La concentration
  référence une source SRD et les identifiants des effets concernés. Les effets actifs restent
  attachés au personnage ou au pion et peuvent survivre à la fin du combat.
- Une résolution d'action référence `combatId`, le combattant acteur (ou nul pour une action
  manuelle du MJ), sa source, ses cibles, ses jets et ses horodatages. Ses états sont `pending`,
  `applied`, `cancelled` ou `undone` ; les actions ne remplacent pas le modèle du monstre ou du sort.

#### Projection du combat

- `CombatGm` est réservé au MJ. Les joueurs reçoivent la scène (`ScenePartyView`) : carte active,
  round, initiative filtrée et tour courant ; le score d'initiative n'est jamais fourni.
- Une entrée joueur de personnage donne `tokenId`, `characterId`, `name` et ses PV. Une entrée de
  créature ne paraît qu'après avoir été vue et ne donne que `tokenId`, `displayName` et
  `healthState`. Hors du champ de vision, c'est le dernier état connu ; pendant le tour d'une
  créature cachée, `currentTurn` vaut `null`.
- Une action proposée reste « en attente du MJ » pour le joueur qui l'a proposée, sans jets ni
  cibles. Une action appliquée utilise `ActionResolutionParty` : seules les cibles visibles sont
  incluses ; la CA, le DD, les PV exacts et les cibles cachées des créatures ne le sont pas.
- Les événements de combat suivent les mêmes projections distinctes MJ/joueurs que les routes REST
  ([ADR 0010](../ADR/0010-evenements-temps-reel.md)).

### Jets de dés

- **Jet (`RollResult`)** : résultat calculé par le serveur, jamais fourni par le client. Le client
  transmet une intention (`RollInput`) : `expression` obligatoire, `advantage` (défaut `none`),
  `visibility` (défaut `public` en campagne), `campaignId` et `characterId`. La notation, ses erreurs
  et ses limites sont définies dans [Notation des dés](notation-des-des.md).
- **Résultat** : `id`, `expression` normalisée, `advantage`, `terms`, `total`, `capped`, `visibility`,
  `roller`, `character` nullable, `campaignId` nullable, `sessionId` nullable, `context` nullable et
  `createdAt`. `terms` détaille les dés (`count`, `sides`, signe, dés gardés, relances et explosions)
  et les constantes ; chaque résultat de dé conserve sa valeur et son état. `capped` signale l'arrêt
  au plafond de sécurité.
- L'expression fait 1 à 100 caractères, comporte au plus 10 termes, 200 dés de base au total et
  100 dés par terme ; les faces vont de 2 à 100 et les constantes de −1 000 à 1 000. Le serveur
  arrête un jet à 400 dés effectivement lancés et à 10 explosions par dé de base. Les probabilités
  calculées par `/dice/probabilities` sont un aperçu, pas un jet ni un `Roll` enregistré.
- **Rattachements** : `roller` est l'utilisateur qui lance le jet. Un jet de campagne peut référencer
  `campaignId`, un `character` et une `sessionId` ; ces références sont nullable selon le contexte.
  Un jet personnel n'a pas de campagne et n'est pas persisté (`id = null`). `context` décrit le type
  du jet (`free`, `skill`, `ability`, `save`, `death`, `abilityScore`, `initiative`, `attack`,
  `damage`, `concentration`, `recharge`, `hitPoints` ou `healing`) et un `ref` nullable ; ce contexte
  ne remplace pas les références aux ressources. `Combatant.initiativeRollId` peut référencer le jet
  d'initiative. Les actions de personnage et les résolutions d'attaque ou de sauvegarde peuvent
  inclure des `RollResult` dans leur réponse, sans transformer le résultat en donnée fournie par le
  client.
- Pour un jet de campagne, le membre et le personnage sont autorisés côté serveur : un joueur ne
  peut rattacher que son personnage de la campagne ; le MJ peut choisir un personnage de cette
  campagne. Hors campagne, `characterId` ne peut désigner qu'un personnage du lanceur, brouillon
  compris.

#### Visibilité des jets

- `public` est visible par toute la campagne ; un joueur ou le MJ peut le choisir.
- `private` est visible par le lanceur et le MJ ; seul un joueur peut le choisir. Un jet personnel
  est toujours privé et visible seulement par son lanceur.
- `hidden` est visible par le MJ seulement et ne peut être choisi que par le MJ.
- Les historiques sont filtrés selon le lecteur avant pagination : le MJ reçoit tous les jets, un
  joueur ses jets privés et les jets publics, et un jeton d'affichage joueurs les jets publics
  seulement. Un jet inaccessible renvoie 404, même à un membre de la campagne, afin de ne pas révéler
  son existence. Les curseurs sont opaques et aucun numéro séquentiel de jet n'est exposé.
- En WebSocket, `roll.created` public est envoyé aux deux canaux ; un jet privé au MJ et à son
  lanceur seulement ; un jet caché au MJ seulement. Les vues des actions et leurs événements
  appliquent aussi leurs propres projections, sans exposer aux joueurs les jets privés ou cachés.

Les détails des champs imbriqués et leurs contraintes de validation sont documentés dans le contrat
OpenAPI. Pour le stockage, les clés étrangères, les index et les règles de suppression en cascade
devront être définis dans les migrations P2 ; ils ne sont pas déduits de ce diagramme conceptuel.
