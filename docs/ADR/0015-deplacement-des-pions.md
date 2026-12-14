# ADR 0015 - Déplacement des pions : le MJ glisse, clique ou vise au clavier

- **Statut** : accepté
- **Date** : 2026-12-13
- **Décideurs** : Vivien, Alexandre, Killian
- **Tâche** : refonte de l'interface web (#16), étape 5

## Contexte

Le MJ déplace un pion avec `updateMapToken` (« Déplacer ou modifier un pion (MJ) » ; un joueur reçoit 403). Jusqu'ici, il choisissait le pion dans une liste puis tapait sa case d'arrivée, dans un dialogue « Déplacer… » ou dans la vue texte de la carte. En partie, c'est lent.

La fiche projet décrit une partie autour d'une vraie table : « Le MJ déplace les pions, ou laisse les joueurs annoncer leurs actions et les saisit pour eux » (partie I). Elle demande aussi :

- murs et portes qui **bloquent les déplacements** (partie F) ;
- mesure des distances selon les règles 5e ;
- déplacement des pions utilisable **sans souris** (bloc 03-A).

La WCAG 2.2 AA ajoute le critère 2.5.7 « Mouvements de glissement » : tout ce qui se fait en glissant doit aussi se faire avec un seul pointeur, sans glisser. Le clavier ne suffit pas pour ce critère.

Une première version de cette ADR laissait aussi les joueurs déplacer leur propre pion, avec une route dédiée, le déplacement restant du tour et des attaques d'opportunité automatiques. Elle n'a jamais été fusionnée : l'équipe l'a retirée le 2026-12-13 pour simplifier le développement, car la fiche ne la demande pas.

## Options envisagées

| Option                                                                      | Avantages                                                                                                   | Inconvénients                                                                                                        |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Garder la saisie de la case d'arrivée                                       | Déjà fait ; aucun geste à apprendre                                                                         | Lent en partie ; le MJ doit lire les coordonnées de la grille                                                        |
| **Le MJ glisse le pion, le clique puis clique la case, ou vise au clavier** | Rapide ; colle à la fiche (le MJ déplace) ; trois façons de faire, dont une sans souris et une sans glisser | Les gestes sur le canvas ne se testent pas avec jsdom : ils se vérifient à la main                                   |
| Les joueurs déplacent leur propre pion, le serveur valide                   | Rythme plus rapide pour les joueurs qui ont l'application                                                   | Hors du périmètre de la fiche ; nouvelle route, nouveaux codes d'erreur, réglage de campagne, attaques d'opportunité |

## Décision

**Seul le MJ déplace les pions, avec `updateMapToken`, de trois façons :**

- **glisser-déposer** le pion sur la carte ;
- **cliquer le pion, puis cliquer sa case d'arrivée** (un seul pointeur, sans glisser : WCAG 2.5.7) ;
- **visée au clavier** : dans la liste des pions, Entrée sur un pion, les flèches déplacent la case visée (annoncée avec la distance), Entrée confirme, Échap annule.

Le serveur refuse une case déjà occupée (`cell_occupied`) ; le navigateur affiche l'erreur sous la carte et l'annonce. Les murs et les portes fermées sont calculés par `packages/rules-engine` (`checkPath`, `reachableCells`, `findPath`), pour que le serveur bloque les déplacements à travers un mur (partie F).

La saisie d'une case (« vers C4 ») disparaît du dialogue et de la vue texte. La vue texte garde la liste des pions, leurs cases et les distances depuis le pion choisi.

## Conséquences

**Positives**

- Le MJ déplace un pion en un geste, à la souris, au doigt ou au clavier.
- Le contrat ne gagne aucune route : le déplacement reste `updateMapToken`.
- Le calcul des chemins vit dans `packages/rules-engine`, prêt pour le serveur (P2).

**Négatives ou à surveiller**

- Après avoir choisi un pion, un clic sur une case vide le déplace : la consigne sous la carte le dit.
- Les gestes sur le canvas (glisser, cliquer puis cliquer) n'ont pas de test automatique : les vérifier à la main avant chaque livraison.
- Les attaques d'opportunité restent au MJ : il propose l'attaque de la créature depuis le menu d'action de la cible, groupe « Réactions ».

## Références

- Fiche projet EpiQuest, parties F (murs, portes, distances), H (combat assisté), I (le MJ déplace les pions) et bloc 03-A (déplacement sans souris)
- WCAG 2.2, critère 2.5.7 « Mouvements de glissement » (niveau AA)
- SRD 5.1, chapitre « Combat » : déplacement et terrain difficile (CC BY 4.0)
- ADR 0007 (moteur de règles côté web), ADR 0008 (contrat d'API), ADR 0009 (une case mesure 1,5 m), ADR 0014 (react-konva)
