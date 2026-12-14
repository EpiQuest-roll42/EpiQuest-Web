# Tester les fonctionnalités à la main

À faire avant une démo, une grosse PR ou une version. Les tests automatiques ne voient ni le canvas de la carte ni les dés 3D.

Cochez au fur et à mesure. Si quelque chose ne va pas, ouvrez une issue avec l'écran, ce que vous avez fait, ce que vous attendiez et ce qui s'est passé.

Le clavier, le zoom et le lecteur d'écran sont dans [accessibilite/README.md](accessibilite/README.md), section 2.

## 0. Préparer

- [ ] `pnpm install`, puis `pnpm build` (le web utilise le moteur de règles compilé).
- [ ] Pas de `.env`, ou `VITE_API_MODE=mock`. Attention : `VITE_API_MODE=` vide empêche l'application de démarrer.
- [ ] `pnpm --filter @lanterne/web dev`, puis ouvrir l'adresse affichée.
- [ ] Vous êtes connecté en RolePlayMaster : MJ de « La Mine perdue », joueur (Mira) dans « Les Brumes du Nord ».
- [ ] Pour arriver déconnecté : `VITE_MOCK_SESSION=anonymous` dans le `.env`, puis relancer.

| Adresse e-mail                    | Mot de passe              |
| --------------------------------- | ------------------------- |
| `roleplaymaster@example.test`     | `SuperSecurePassword123!` |
| `gardiennedesbrumes@example.test` | `SuperSecurePassword123!` |

Les données sont en mémoire : recharger la page remet tout à zéro. Les dés sont tirés au hasard. L'écran de table s'ouvre dans une autre fenêtre et ne voit pas ce que vous changez côté MJ (ce sera réglé en P2).

## 1. Compte

- [ ] Connexion, formulaire vide : un message sous chaque champ, focus sur le premier.
- [ ] Mauvais mot de passe : le même message qu'avec une adresse inconnue.
- [ ] Cinq échecs d'affilée : message « trop de tentatives ».
- [ ] Bon mot de passe : arrivée sur « Mes campagnes ».
- [ ] Inscription avec un pseudo « Ki » ou un mot de passe de moins de 12 caractères : message sous le champ, la jauge réagit.
- [ ] Inscription avec `GardienneDesBrumes` ou `gardiennedesbrumes@example.test` : « déjà utilisé ».
- [ ] Inscription valide : compte créé et connecté.
- [ ] Menu du compte (en haut à droite) : s'ouvre au clic, se ferme avec Échap (focus rendu au bouton), contient « Profil » et « Paramètres ».
- [ ] Profil : pseudo, e-mail et date d'inscription. Changer le pseudo annonce « Pseudo enregistré. » ; un pseudo pris est refusé.
- [ ] Paramètres : l'e-mail est affiché mais ne se modifie pas.
- [ ] Changer le mot de passe : refusé avec un mauvais mot de passe actuel, accepté sinon, et le nouveau marche à la connexion suivante.
- [ ] Décocher « Faire rouler les dés en 3D à chaque jet » : plus de dés animés.
- [ ] Déconnexion : retour à la connexion avec « Déconnexion effectuée. ».
- [ ] Supprimer le compte (en dernier) : demande le mot de passe, puis « Compte supprimé. ».

## 2. Campagnes

- [ ] « Mes campagnes » : huit campagnes, quatre en MJ et quatre en joueur.
- [ ] Les cas limites s'affichent bien : « La Crypte du Veilleur » sans joueur, un nom de 60 caractères, « Le Phare des Noyés » sans personnage.
- [ ] Rejoindre avec `B4STN-M4R3S` : aperçu du « Bastion des Marées », puis la campagne arrive en fin de liste.
- [ ] `7KQ2M-9XMAT` : aperçu de « La Mine perdue », puis refus (vous en êtes le MJ).
- [ ] `ABCDI-23456` : erreur qui donne le format attendu.
- [ ] Un autre code bien formé : « Ce code est inconnu ou a expiré… ».
- [ ] `/rejoindre#B4STN-M4R3S` : le champ est prérempli.
- [ ] « Créer une campagne » ouvre sa préparation.
- [ ] Choisir son personnage dans « Le Phare des Noyés » : seuls les personnages libres sont proposés.
- [ ] Quitter une campagne de joueur : confirmation, puis elle disparaît.
- [ ] `/campagnes/<id>/quitter` sur une campagne de MJ : renvoie vers les réglages pour la supprimer.

## 3. Personnages

- [ ] Fiche de Mira : caractéristiques, combat, compétences, inventaire, sorts.
- [ ] Repos court puis long : résumé annoncé, PV et ressources mis à jour.
- [ ] Monter de niveau (Mira, niveau 3) : PV par la moyenne ou par un jet, capacités gagnées. Au niveau 4, amélioration de caractéristiques.
- [ ] Nouveau personnage : les 8 étapes, de l'espèce au résumé.
- [ ] Caractéristiques : achat de 27 points (les boutons + et − bloqués disent pourquoi), tableau standard, 4d6.
- [ ] « Terminer la création » n'apparaît qu'au résumé, quand tout est rempli.
- [ ] Brouillon « Isolde » : « Reprendre la création » rouvre la première étape incomplète.

## 4. Bestiaire

- [ ] Recherche par nom, filtres type, taille et FP ; le nombre de résultats est annoncé.
- [ ] Fiche d'une créature, avec la mention d'attribution.
- [ ] « Ajouter à une rencontre » dans « La Mine perdue » : le lien mène à la rencontre.

## 5. Préparation (« La Mine perdue »)

- [ ] S'ouvre sur la section Carte. Menu en trois groupes avec le nombre d'éléments.
- [ ] Clore la séance, en ouvrir une autre. « Ouvrir la Vue MJ » mène à la table.
- [ ] PNJ, lieux, quêtes, documents, notes : créer, modifier, supprimer. Un champ trop long est refusé. Les objectifs de quête se cochent.
- [ ] « Révéler aux joueurs » sur le document caché.
- [ ] Joueurs et invitations : copier le code et le lien, retirer un joueur.
- [ ] Réglages : changer nom et description. Supprimer la campagne en dernier.
- [ ] Rencontre « Embuscade au puits » : ajouter des créatures, en cacher une, changer le nombre, enregistrer. La difficulté est recalculée. Placer les pions sur la carte active.

## 6. Éditeur de carte

Ouvrir « Galerie effondrée » depuis la section Carte, et créer aussi une carte hexagonale.

- [ ] Créer une carte : nom vide ou plus de 100 colonnes refusés. En hexagonal, Mur et Porte sont grisés avec une note.
- [ ] Mur : le coin survolé est marqué.
- [ ] Mur : des clics successifs tracent une chaîne, avec la longueur en aperçu (« 4 cases, 6 m »).
- [ ] Mur : le tracé s'arrête par un clic sur le dernier coin, Échap, clic droit ou « Terminer le tracé ».
- [ ] Mur : glisser d'un coin à l'autre pose un seul mur, droit même si le geste est de biais.
- [ ] Mur : au doigt (tablette ou mode tactile), le tracé en chaîne et « Terminer le tracé » marchent.
- [ ] Porte : le bord survolé est marqué, un clic pose la porte.
- [ ] Porte sur le mur de la colonne H : le mur est coupé, l'annonce dit « mur coupé ».
- [ ] Porte avec « Porte secrète » cochée : elle est secrète.
- [ ] Au clavier (Tab jusqu'à la grille sous la carte) : les flèches déplacent la case cerclée, son nom s'affiche.
- [ ] Mur au clavier : choisir le côté, Entrée sur la case de départ, Entrée sur la case d'arrivée. Deux cases mal alignées affichent une alerte.
- [ ] Zone : glisser sur des cases les choisit toutes, même vite. Un glisser qui part d'une case choisie les retire. Un clic choisit une seule case.
- [ ] Zone : la nommer et l'ajouter, publique ou MJ. Refaire sur la carte hexagonale.
- [ ] Décor : en poser un sur le calque Décor, puis sur le calque MJ.
- [ ] Pion : glisser Gorak (G5) sur une case libre, départ et arrivée sont marqués. Clic puis clic marche aussi. Case occupée refusée.
- [ ] Brouillard : peindre en glissant, « Révéler », « Recacher », puis « Toute la carte visible ».
- [ ] Gabarit : une sphère, puis un cône orienté. Le modifier depuis la sélection.
- [ ] Mesure : glisser d'une case à une autre affiche la distance en direct, gardée au relâchement. Deux clics marchent aussi.
- [ ] Sélection : ouvrir ou fermer la porte secrète de H4, retirer un décor.
- [ ] Masquer le calque MJ cache son décor dans l'éditeur seulement.
- [ ] Enregistrer : « Modifications non enregistrées » disparaît, « Carte enregistrée » est annoncé.
- [ ] Fond : un PNG est accepté, un fichier texte renommé en `.png` est refusé.
- [ ] « Afficher aux joueurs » en fait la carte active.
- [ ] La vue texte liste murs, portes, zones, décor, pions et gabarits.

## 7. Table du MJ (« La Mine perdue »)

- [ ] Zoom par les boutons et Ctrl + molette, glisser la carte zoomée, « Ajuster la carte ».
- [ ] La créature cachée a un cadre pointillé.
- [ ] Glisser un pion : la case visée et la distance s'affichent pendant le geste.
- [ ] Cliquer un pion puis une case libre le déplace.
- [ ] Au clavier : Entrée sur un pion de la liste, flèches, Entrée. Échap annule.
- [ ] Case occupée : refus affiché, le pion ne bouge pas.
- [ ] Menu d'un pion : clic droit, appui long, touche Menu, Maj+F10 ou bouton « Actions sur … ».
- [ ] Le menu montre les attaques à portée, celles hors de portée grisées, les réactions, « Ajouter un effet… » et « Cacher aux joueurs ».
- [ ] Au tour de Gorak, « Faire agir une créature » : attaque, cible, « Proposer l'action ».
- [ ] L'action en attente se modifie, s'applique ou s'annule.
- [ ] « Tour suivant » est bloqué tant qu'une action attend.
- [ ] L'annonce du tour suivant cite les effets terminés et ceux à valider.
- [ ] « Ajouter un effet » : un état du SRD avec une durée, puis un effet libre (« En feu », début du tour, 1d4 feu, 2 rounds). Il apparaît dans l'initiative.
- [ ] « Corriger les PV » sur un combattant.
- [ ] Journal groupé par tour ; « Défaire » une action appliquée.
- [ ] « Terminer le combat » (refusé si une action attend), puis « Lancer un combat » : l'initiative est tirée.
- [ ] Dés : composer `2d6+1d20`, lancer. Un jet public, un privé, un caché.
- [ ] Les dés 3D roulent, sauf si le système demande moins d'animations.
- [ ] Afficher un document révélé sur l'écran de table, puis le retirer.
- [ ] Vue texte : choisir un pion donne la distance des autres. « Derniers événements » liste déplacements et portes, avec « MJ seulement ».
- [ ] « Ouvrir l'écran de table » ouvre une fenêtre ; si les pop-up sont bloquées, un message le dit.

## 8. Écran de partie (« Les Brumes du Nord », en joueur)

- [ ] Rien de caché, ni dans la page ni dans la vue texte : pas de créature cachée, pas de PV exacts de monstre (« Indemne », « Blessé », « À terre »), pas de jet caché du MJ ni de jet privé d'un autre joueur, pas d'effet, de document ou de note cachés.
- [ ] Carte en lecture seule.
- [ ] Un jet public, un jet privé. Pas d'option « Caché ».
- [ ] Ma fiche : PV en texte, CA, emplacements de sorts, effets.
- [ ] En combat, une note remplace les boutons de repos ; hors combat, les repos marchent.
- [ ] Les changements du MJ arrivent en moins de 5 secondes (dans le même onglet, limite du mock).

## 9. Écran de table

- [ ] Ouvert depuis la table du MJ : palette « table de jeu » et texte agrandi, quelle que soit la palette du système.
- [ ] Round, tour, carte sur toute la hauteur, initiative, derniers jets publics. Un document affiché remplace la carte.
- [ ] Rien de caché (mêmes points qu'en section 8).
- [ ] `/vue-joueurs` sans campagne : une aide dit de l'ouvrir depuis le MJ.
- [ ] Plein écran par F11, il n'y a pas de bouton.

## 10. Écrans transverses

- [ ] « À propos » : attribution du SRD 5.1 (CC BY 4.0), licences, lien vers l'accessibilité.
- [ ] `/nimporte-quoi` : page introuvable avec un lien de retour.
- [ ] Passer le système en sombre puis en clair : la palette suit sans recharger.
- [ ] Moins d'animations demandé par le système : plus d'animation, pas de dés 3D.
- [ ] Fenêtre de 320 px : pas de défilement horizontal.

## 11. Retiré le 2026-12-13 (ne pas le chercher)

- Déplacement des pions par les joueurs, attaques d'opportunité automatiques, formulaire « Réaction ».
- Mot de passe oublié, réinitialisation, changement d'e-mail.
- Transfert du rôle de MJ, renouvellement du code d'invitation.
- Gestion des liens d'affichage, bouton « Plein écran ».
- Bouton de palette, aperçu de la préparation.
- Dialogue « Déplacer… » et champ « de C4 à F4 » de l'éditeur.

## 12. Résultats

| Date | Qui | Navigateur | Sections testées | Issues ouvertes |
| ---- | --- | ---------- | ---------------- | --------------- |
|      |     |            |                  |                 |
