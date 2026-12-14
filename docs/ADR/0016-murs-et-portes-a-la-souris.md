# ADR 0016 - Murs et portes tracés à la souris sur les coins de la grille

- **Statut** : proposé
- **Date** : 2026-12-13
- **Décideurs** : Vivien, Alexandre, Killian
- **Tâche** : refonte de l'interface web (#16), éditeur de carte

## Contexte

Dans le contrat, un mur ou une porte est un segment entre deux sommets de la grille carrée (`Vertex`, de (0, 0) à (100, 100)).

L'éditeur faisait pourtant raisonner en cases : choisir un « Côté », cliquer une case de départ puis une case d'arrivée, ou taper « de C4 à F4 ». Fermer une pièce demandait quatre tracés et trois changements de côté. Percer une porte obligeait à supprimer le mur et à en tracer deux plus courts.

Contraintes :

- WCAG 2.2 AA : un glisser a une alternative à un seul pointeur (2.5.7), et tout se fait au clavier (2.1.1).
- Murs et portes sur grille carrée seulement (`walls_require_square_grid`).
- Le contrat ne change pas.

## Options envisagées

| Option                               | Pour                                                         | Contre                                                         |
| ------------------------------------ | ------------------------------------------------------------ | -------------------------------------------------------------- |
| Garder cases et côté, sans le champ  | Rien à écrire                                                | Une pièce demande toujours quatre tracés                       |
| Pointer les sommets, sans diagonales | Suit le contrat ; une pièce en cinq clics ; porte en un clic | Géométrie à écrire et tester ; le clavier garde son chemin     |
| Dessin libre avec diagonales         | Proche d'un logiciel de dessin                               | Complique le brouillard, la vue texte et la sélection par case |

## Décision

On pointe les sommets, sans diagonales.

- Mur : le coin le plus proche est marqué au survol. Chaque clic ajoute un mur depuis le coin précédent. Échap, un clic droit, un clic sur le dernier coin ou « Terminer le tracé » arrête la chaîne. Glisser d'un coin à un autre pose un seul mur. Le tracé suit l'axe dominant et l'aperçu donne sa longueur (« 4 cases, 6 m »).
- Porte : le bord le plus proche est marqué, un clic y pose une porte fermée d'une case. Sur un mur, la porte le coupe en deux morceaux. « Porte secrète » reste.
- Clavier : la grille garde « Côté », puis Entrée sur la case de départ et sur la case d'arrivée. Le champ « de C4 à F4 » disparaît.
- Retirer un mur ou une porte se fait avec l'outil Sélection.

La géométrie est dans `viewModels/mapEditor.ts`, en fonctions pures testées (`nearestVertex`, `nearestEdge`, `snapToAxis`, `cutWalls`). Le canvas montre l'aperçu et renvoie la position au ViewModel (ADR 0014).

## Conséquences

Positives :

- Une pièce se trace en une chaîne de clics, une porte en un clic.
- Plus aucune saisie de texte pour placer un élément.
- Le contrat, le mock et le moteur de règles ne changent pas.

À surveiller :

- Le geste n'est pas testable dans jsdom : la géométrie est testée, le geste se vérifie à la main.
- Le chemin clavier est moins direct, mais complet.
- Pas de diagonales, alors que le contrat les permet. À décider plus tard si une carte en a besoin.
- Couper un mur en crée deux : on approche plus vite de la limite de 2 000 murs.

## Références

- ADR 0014 (react-konva), ADR 0015 (déplacement des pions)
- `Vertex`, `WallInput` et `DoorInput` dans `packages/api-contract/openapi.yaml`
- WCAG 2.2 : 2.1.1 Clavier, 2.5.7 Mouvements de glissement
