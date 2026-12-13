# ADR 0014 - react-konva pour afficher et manipuler la carte

- **Statut** : accepté
- **Date** : 2026-12-10
- **Décideurs** : Vivien, Alexandre, Killian
- **Tâche** : refonte de l'interface web (#16), étape 5

## Contexte

La carte est aujourd'hui une grille HTML (`role="grid"`) : une case par élément, des outils en boutons radio, et des pions déplacés en choisissant le pion dans une liste puis en tapant sa case d'arrivée. C'est accessible au clavier, mais lent et peu intuitif à la souris : pas de glisser-déposer, pas de zoom ni de déplacement de la vue, des murs tracés case par case.

La même carte sert à quatre endroits : l'éditeur de cartes, la table du MJ, la partie d'un joueur et la vue joueurs affichée sur un second écran (fiche projet, partie F et partie I). La fiche demande :

- grille carrée ou hexagonale, image de fond, décor, calques (fond, décor, pions, calque du MJ) ;
- murs et portes, brouillard de guerre, gabarits de zones (cône, ligne, sphère, cube), mesure des distances ;
- déplacement des pions **utilisable sans souris**, et une vue alternative textuelle (bloc 03-A).

Une grille de 100 × 100 cases fait 10 000 éléments HTML : la grille DOM devient lourde à cette taille, surtout avec le brouillard et les gabarits.

## Options envisagées

| Option                                      | Avantages                                                                                                                                                                                                                                       | Inconvénients                                                                                                                                |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **react-konva** (Konva, canvas 2D)          | Licence MIT ; graphe de scène en composants React (`Stage`, `Layer`, `Rect`, `Image`) ; glisser-déposer, zoom, transformations et détection des clics fournis ; calques natifs ; compatible React 19 (react-konva 19) ; pensé pour des éditeurs | Un canvas n'est pas lu par les lecteurs d'écran : il faut garder une alternative accessible ; environ 60 ko compressés de plus               |
| PixiJS (WebGL) et `@pixi/react`             | Licence MIT ; très performant ; lumière, ombres et filtres (utile pour la vision dans le noir, en bonus)                                                                                                                                        | Moteur de jeu plus lourd et plus bas niveau : glisser-déposer, sélection et poignées sont à écrire ; même problème d'accessibilité que Konva |
| SVG maison et `@use-gesture/react`          | Éléments DOM, donc accessibles ; aucune bibliothèque de rendu                                                                                                                                                                                   | Tout est à écrire (zoom, calques, sélection, poignées) ; lent avec des milliers de cases et de chemins                                       |
| Garder la grille HTML et ajouter le glisser | Rien à changer dans l'architecture                                                                                                                                                                                                              | Ne règle ni le poids des grandes cartes, ni le zoom, ni le dessin des murs et des gabarits                                                   |

## Décision

La carte est rendue avec **react-konva**. Un seul composant de carte sert aux quatre écrans, avec des modes : édition (éditeur), MJ (table), joueur et affichage (vue joueurs, en lecture seule). Konva l'emporte parce que le besoin est celui d'un éditeur (sélectionner, glisser, dessiner, déplacer la vue), pas celui d'un jeu ; rien n'empêche de passer à PixiJS plus tard si la lumière dynamique devient un besoin.

Les règles du projet restent les mêmes :

- **La View ne fait que dessiner** : le composant reçoit l'état de la carte du ViewModel (`toGmMapView`, `toPlayerMapView`) et lui renvoie des intentions (« déplacer ce pion vers C4 »). Konva n'appelle jamais l'API.
- **Le serveur fait autorité** : un glisser-déposer affiche un aperçu (case visée et distance), puis envoie l'intention ; la position affichée est celle que le serveur renvoie (ADR 0015).
- **Projection par spectateur** : le mode joueur et le mode affichage ne reçoivent que la scène `party` ; le canvas ne peut pas dessiner ce que le client n'a pas.
- **Accessibilité** : le canvas est décoratif (`aria-hidden`), et la grille au clavier existante (`role="grid"`, une case dans l'ordre de tabulation, flèches, Entrée) reste, synchronisée avec la sélection du canvas. Dans l'éditeur (étape 5g), elle est posée sous la carte et masquée visuellement : la case qui a le focus est cerclée sur le canvas et son nom s'affiche sous la carte, pour que le focus reste visible. La vue texte reste. Le focus est toujours visible, y compris sur le pion choisi dans le canvas.
- **Hexagones** : les calculs de grille hexagonale passent par `honeycomb-grid` (MIT), ou par le moteur de règles s'il les fournit ; la règle de distance (une case par pas, diagonale comprise) vit dans `packages/rules-engine`, pour être la même côté web et côté serveur.

## Conséquences

**Positives**

- Glisser-déposer des pions, zoom, déplacement de la vue, tracé des murs à la souris, gabarits qui suivent le curseur.
- Les grandes cartes restent fluides : un canvas par calque au lieu de milliers d'éléments.
- Un seul composant de carte à maintenir pour l'éditeur, la table, la partie et la vue joueurs.

**Négatives ou à surveiller**

- Deux représentations à garder synchronisées : le canvas et la grille accessible. Les tests de la grille et de la vue texte restent la référence pour l'accessibilité.
- jsdom n'a pas de canvas : les tests du composant Konva vérifient les intentions envoyées au ViewModel, et le rendu se vérifie par captures dans un navigateur.
- Konva est chargé à la demande avec les écrans de carte, comme three.js (ADR 0013), pour ne pas alourdir le premier chargement. Mesure du build au 2026-12-10 : le fichier de la carte (Konva, react-konva et son moteur de rendu compris) pèse environ 106 ko compressés, plus que les 60 ko estimés ; le fichier principal n'en contient rien.
- La licence MIT de Konva et de react-konva est ajoutée à `THIRD_PARTY_NOTICES.md` et à l'écran « À propos » au moment de l'installation.

## Références

- Konva : <https://konvajs.org> (licence MIT)
- react-konva : <https://github.com/konvajs/react-konva> (licence MIT)
- honeycomb-grid : <https://github.com/flauwekeul/honeycomb> (licence MIT)
- Fiche projet EpiQuest, parties F (cartes), I (deux vues synchronisées) et bloc 03-A (accessibilité)
- ADR 0007 (le web dépend du moteur de règles), ADR 0009 (une case mesure 1,5 m), ADR 0013 (chargement à la demande)
