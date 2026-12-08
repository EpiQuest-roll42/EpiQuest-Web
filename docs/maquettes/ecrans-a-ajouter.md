# Écrans web à ajouter aux maquettes

> Écrans web d'EpiQuest qui manquent dans les maquettes Figma. Chaque description s'appuie sur le sujet du projet et sur le contrat d'API : un écran ne propose que les actions prévues par le projet, sans fonctionnalité en plus. Les règles valables pour tous les écrans sont regroupées dans la [partie 6](#6-règles-communes).

## Sommaire

1. Campagnes : aperçu d'une invitation, créer une campagne, inviter des joueurs, quitter une campagne, transférer le rôle de MJ, choisir son personnage
2. Préparation de campagne : vue d'ensemble, éditeur de carte, constructeur de rencontres, PNJ, lieux, quêtes et notes, documents à révéler
3. Personnages : mes personnages, fiche de personnage, montée de niveau, création de personnage
4. Partie : écran du joueur en partie, ajouter un effet, vue texte de la carte, gérer la Vue joueurs, états de la Vue MJ
5. Écrans transverses : bestiaire, à propos et mentions légales, mot de passe oublié, page introuvable et erreur
6. Règles communes

## 1. Campagnes

### 1.1 Aperçu d'une invitation

**Type :** popup · **Pour :** tous · **Depuis :** le panneau « Rejoindre une campagne » de Mes campagnes

Permet de vérifier une campagne avant de la rejoindre avec un code d'invitation.

**Contenu**

- Titre « Rejoindre une campagne », puis le nom de la campagne.
- Pseudo du MJ et nombre de joueurs (« Aucun joueur pour l'instant » s'il n'y en a pas).
- Rappel : on rejoint la campagne comme joueur, et on choisit son personnage ensuite.

Le serveur ne renvoie que ces trois informations : ni description ni liste des membres, qu'un non-membre n'a pas à voir.

**Actions**

- « Rejoindre la campagne » : ajoute l'utilisateur à la campagne et actualise sa liste de campagnes.
- « Annuler » : ferme la popup sans perdre le code saisi.

**États à prévoir**

- Dans le panneau, avant la popup : code mal formé, code inconnu ou expiré, trop de tentatives.
- Dans la popup : déjà membre de la campagne, code renouvelé entre la vérification et la confirmation.

### 1.2 Créer une campagne

**Type :** page ou popup · **Pour :** tous · **Depuis :** le panneau « Passer MJ » de Mes campagnes

Le créateur devient MJ de la campagne.

**Formulaire**

- Nom : obligatoire, de 3 à 60 caractères (exemple : « La Crypte de l'Aube »).
- Description : facultative, 2 000 caractères au plus, avec un compteur.

**Bloc « Et ensuite ? »** : le code d'invitation est créé avec la campagne ; l'étape suivante est la préparation et la première carte.

**Actions** : « Annuler » (retour à Mes campagnes), « Créer la campagne » (ouvre la préparation).

**États à prévoir** : nom vide, trop court ou trop long ; création en cours ; erreur du serveur.

### 1.3 Inviter des joueurs

**Type :** popup · **Pour :** MJ · **Depuis :** Mes campagnes et la préparation

Titre « Inviter des joueurs », avec le nom de la campagne.

**Code d'invitation**

- Le code en grand (`7KQ2M-9XMAT`) et le lien complet.
- « Copier le code » et « Copier le lien », avec une confirmation affichée et annoncée.
- « Renouveler le code », après une confirmation : l'ancien code cesse de fonctionner immédiatement.

**Membres** : pour chacun, le pseudo, le personnage ou « Pas encore de personnage », et « Retirer le joueur ». Le retrait demande une confirmation et déconnecte le joueur de la partie immédiatement.

**États à prévoir** : aucun joueur, code renouvelé, erreur de chargement des membres.

### 1.4 Quitter une campagne

**Type :** popup de confirmation · **Pour :** joueurs · **Depuis :** la carte de la campagne

**Contenu** : titre « Quitter cette campagne ? » avec le nom de la campagne ; la campagne disparaîtra de la liste, et il faudra un nouveau code pour y revenir.

**Actions** : « Annuler », « Quitter la campagne ».

Un MJ ne peut pas quitter sa campagne sans avoir transféré son rôle : sa carte ne propose donc pas cette action.

### 1.5 Transférer le rôle de MJ

**Type :** popup ou page · **Pour :** MJ · **Depuis :** la carte de la campagne

**Choix du nouveau MJ** : la liste des joueurs en boutons radio, avec pseudo et personnage.

**Conséquences, écrites en clair**

- Le joueur choisi devient MJ et accède à tout ce qui est réservé au MJ : carte complète, brouillard, notes, PNJ, gestion de la campagne.
- L'ancien MJ devient joueur, sans personnage, et perd l'accès à la Vue MJ.

**Confirmation** : case « J'ai compris les conséquences du transfert de rôle ».

**Actions** : « Annuler », « Transférer le rôle ».

**États à prévoir** : aucun joueur (proposer d'en inviter), aucun joueur choisi, case non cochée, erreur du serveur.

### 1.6 Choisir son personnage dans une campagne

**Type :** popup · **Pour :** joueurs · **Depuis :** la carte de la campagne

**Contenu** : une carte par personnage, avec nom, espèce, classe et niveau. Seuls les personnages libres sont proposés : le serveur refuse un personnage déjà engagé dans une autre campagne.

**Actions** : choisir un personnage puis « Confirmer », « Créer un personnage », « Annuler ».

**États à prévoir** : aucun personnage disponible, erreur lors du choix.

## 2. Préparation de campagne

Tous les écrans de cette partie sont réservés au MJ.

### 2.1 Vue d'ensemble

**Type :** page · **Adresse :** `/campagnes/:campaignId/preparation`

Le centre de gestion de la campagne : le MJ y retrouve tout ce qu'il a préparé et ouvre chaque élément pour le modifier.

**Barre supérieure** : nom de la campagne et « Préparation », « Ouvrir la Vue MJ », puis « Ouvrir une séance » ou, si une séance est ouverte, son numéro et « Clore la séance ».

**Menu latéral** : Vue d'ensemble, Cartes, Rencontres, PNJ, Lieux, Quêtes, Documents, Notes, Joueurs et invitations, Réglages.

**Blocs de la zone principale**, chacun avec un lien vers sa section :

- Cartes : miniature et nom ; la carte affichée aux joueurs est signalée ; « Créer une carte ».
- Rencontres : nom, nombre de créatures, difficulté.
- Documents : titre, type, « Caché » ou « Révélé ».
- Quêtes actives : titre et avancement.
- Notes : les dernières, avec leur titre et le début du texte.

**Colonne latérale** : les membres (pseudo et personnage), avec un accès aux invitations ; les séances passées (numéro et date).

**Réglages** : modifier le nom et la description ; supprimer la campagne, après confirmation.

**Campagne neuve** : chaque bloc vide propose de créer son premier élément, par exemple « Aucune carte pour le moment » et « Créer la première carte ».

### 2.2 Éditeur de carte

**Type :** page · **Depuis :** Préparation > Cartes

**Création d'une carte** (popup avant l'éditeur)

- Nom.
- Grille carrée ou hexagonale ; les murs et les portes n'existent que sur une grille carrée.
- Nombre de colonnes et de lignes, de 1 à 100.
- Rappel : une case vaut 1,5 m.

**Barre supérieure** : nom de la carte, retour à la préparation, « Enregistrer », « Afficher aux joueurs » (la carte devient la scène affichée).

**Outils**, chacun avec un libellé visible et un état sélectionné repérable :

1. Sélection : choisir un élément et afficher ses propriétés.
2. Mur : obstacle qui bloque les déplacements et la ligne de vue.
3. Porte : ouverte ou fermée.
4. Zone : délimiter une partie de la carte et la nommer.
5. Décor.
6. Pion : poser et déplacer les personnages et les créatures.
7. Brouillard : révéler ou recacher des cases.
8. Gabarit : zone d'effet en sphère, cône, ligne, cube ou cylindre.
9. Mesure : distance entre deux cases, en mètres.

**Carte** : la grille et ses coordonnées (colonnes A, B, C…, lignes 1, 2, 3…), le fond et les éléments posés ; la case sélectionnée est nommée (`C4`).

**Panneau de droite**

- Calques : Fond, Décor, Pions, Calque MJ. Le calque MJ n'est jamais envoyé aux joueurs.
- Propriétés de la sélection : état d'une porte, nom d'une zone (qu'un lieu peut reprendre, voir 2.4), case d'un pion.

**Fond de carte** : PNG, JPEG ou WebP, 10 Mo et 8 192 × 8 192 pixels au plus.

**Brouillard** : « Révéler » et « Recacher » ; option « Toute la carte visible », pour une ville ou un plan connu. La révélation automatique par la ligne de vue arrive en P3.

**Sans souris** : tracer un mur en choisissant au clavier sa case de départ puis sa case d'arrivée, ou en saisissant « de C4 à F4 ».

**États à prévoir** : format d'image refusé, image trop lourde, enregistrement refusé parce que la carte a changé ailleurs entre-temps (avec « Recharger »).

### 2.3 Constructeur de rencontres

**Type :** page · **Depuis :** Préparation > Rencontres

Compose une rencontre à partir du bestiaire et calcule sa difficulté pour le groupe.

**À gauche, le bestiaire** : recherche, filtres (FP, type, taille), résultats avec nom, FP et PX. Choisir une créature l'ajoute à la rencontre.

**Au centre, la rencontre**

- Nom.
- Pour chaque créature : nom, FP, PX, nombre (boutons − et +), « Retirer ».
- Niveaux du groupe : par défaut ceux des personnages de la campagne, modifiables.

**À droite, la difficulté**

- En toutes lettres : Triviale, Facile, Moyenne, Difficile ou Mortelle.
- PX total et PX ajustés selon le nombre de créatures.
- Barre des seuils de difficulté. Les seuils viennent de l'API et leur source n'est pas encore choisie (ADR à écrire avant P3-05) : la maquette les montre sans vrais chiffres et ne reprend aucun tableau d'un livre payant.

**Actions**

- « Enregistrer ».
- « Placer sur une carte » : choisir la carte, puis le calcul des PV des créatures (moyenne ou jet du serveur).

### 2.4 PNJ, lieux, quêtes et notes

**Type :** page · **Depuis :** Préparation

Même mise en page pour les quatre : la liste à gauche avec « Créer », la fiche modifiable à droite avec « Enregistrer » et « Supprimer ». Les champs sont en texte brut, sans éditeur HTML ni Markdown.

- **PNJ** : nom, description, statistiques choisies dans le bestiaire, lieu où on le rencontre.
- **Lieu** : nom, description, carte et zone de la carte associées.
- **Quête** : titre, description, état (en cours, terminée, échouée, abandonnée), objectifs à cocher (50 au plus).
- **Note** : titre, texte, liens vers des PNJ, des lieux ou des quêtes.

### 2.5 Documents à révéler

**Type :** page · **Depuis :** Préparation > Documents

Des documents préparés pour être montrés aux joueurs pendant la partie.

**Liste** : titre, type (texte ou image), « Caché » ou « Révélé le … » ; « Ajouter un document ».

**Fiche** : titre ; texte, ou image importée avec son aperçu ; notes du MJ.

**Actions** : « Enregistrer », « Révéler », « Recacher », « Afficher en grand sur la Vue joueurs ».

**Variante de la Vue joueurs** : un document affiché en grand, avec son titre et son contenu, sans les notes du MJ.

## 3. Personnages

### 3.1 Mes personnages

**Type :** page · **Pour :** tous · **Adresse :** `/personnages`

**Contenu** : « Créer un personnage », puis une carte par personnage avec nom, espèce, classe et niveau, campagne ou « Sans campagne ». Exemple : « Arwen · Haute-elfe · Rôdeuse niveau 3 · La Crypte de l'Aube ».

**Brouillons** : marqués « Brouillon », avec « Reprendre la création », qui rouvre la dernière étape enregistrée.

**Actions** : ouvrir la fiche, supprimer après confirmation.

**État vide** : « Tu n'as pas encore de personnage », avec « Créer un personnage ».

### 3.2 Fiche de personnage

**Type :** page · **Pour :** le propriétaire, et le MJ de sa campagne · **Adresse :** `/personnages/:characterId`

**En-tête**

- Nom, espèce, classe et niveau, historique, sous-classe, campagne.
- Actions : modifier le nom et les notes, « Exporter en PDF », « Monter de niveau » quand c'est possible.

**Combat**

- PV actuels, maximum et temporaires ; « Corriger les PV » : dégâts, soins ou PV temporaires.
- CA, initiative, vitesse, bonus de maîtrise, Perception passive.
- Dés de vie restants et leur type.
- Jets contre la mort : réussites et échecs écrits en texte.
- États et effets actifs, avec leur durée.

**Caractéristiques** : les six valeurs et leur modificateur ; les jets de sauvegarde avec leur bonus et la maîtrise indiquée.

**Compétences** : nom, caractéristique, bonus, maîtrise. Chaque compétence lance son test ; le résultat (dé, modificateurs, total) s'affiche avec le composant « Résultat de jet ». Le joueur choisit « Public » ou « Privé » ; « Caché » est réservé au MJ.

**Attaques** : nom, bonus d'attaque, dégâts et leur type.

**Sorts** : DD et bonus d'attaque, sorts connus, emplacements par niveau (« 2 sur 3 »), concentration en cours.

**Capacités** : nom, description, source (classe, espèce ou historique).

**Inventaire**

- Objets : nom, quantité, équipé ou non, poids.
- Poids porté et poids maximum.
- Argent : pc, pa, pe, po, pp.
- Ajouter un objet du SRD ou un objet libre, le modifier, le retirer.

**Repos**

- Repos court : popup pour choisir combien de dés de vie dépenser, puis ce qui est récupéré.
- Repos long : confirmation.

**Détail des calculs** : chaque valeur calculée se déplie. Exemple : CA 15 = armure de cuir 11 + Dextérité 3 + style de combat Défense 1.

**Variante MJ** : le MJ corrige les PV, les ressources et l'inventaire, mais ne peut pas monter le personnage de niveau.

### 3.3 Montée de niveau

**Type :** page ou popup · **Pour :** le propriétaire · **Depuis :** la fiche

Le niveau 5 est le maximum du projet.

1. **Points de vie** : lancer le dé de vie (c'est le serveur qui lance) ou prendre la moyenne, plus le modificateur de Constitution ; le calcul est affiché.
2. **Capacités obtenues** à ce niveau : nom, description, source.
3. **Choix** selon la classe et le niveau : sous-classe, sorts…
4. **Augmentation de caractéristiques**, quand le niveau en donne une : 2 points, 2 au plus par caractéristique, plafond à 20, valeurs avant et après.
5. **Récapitulatif** des changements, puis « Monter au niveau 4 ».

### 3.4 Création de personnage

**Type :** assistant en 8 étapes · **Pour :** tous

Seule l'étape 4 est maquettée ; les autres gardent sa mise en page : étapes à gauche, choix au centre, aperçu du personnage à droite, recalculé à chaque choix.

1. **Espèce** : espèces du SRD 5.1, avec description, taille, vitesse et traits.
2. **Classe** : description, dé de vie, maîtrises, caractéristique principale.
3. **Historique** : le SRD 5.1 n'en propose qu'un, Acolyte ; afficher ses compétences, ses maîtrises et ses éléments.
4. **Caractéristiques** : déjà maquettée (achat de points, tableau standard, 4d6). Ajouter l'état « jet de 4d6 » : six valeurs tirées par le serveur, à répartir.
5. **Compétences et maîtrises** : choix permis par la classe et l'historique, avec le nombre de choix restants écrit en texte.
6. **Équipement de départ** : équipement proposé par la classe, ou argent de départ quand la classe le permet.
7. **Sorts** : seulement pour les classes qui en lancent (sinon « Sans objet ») ; niveau, description, nombre de sorts à choisir.
8. **Résumé** : la fiche complète, les avertissements avec un lien vers leur étape, puis « Terminer la création ».

## 4. Partie

### 4.1 Écran du joueur en partie

**Type :** page · **Pour :** joueurs · **Adresse :** `/campagnes/:campaignId/partie`

L'écran personnel du joueur pendant une séance. À ne pas confondre avec la Vue joueurs, l'écran partagé de la table.

- **Fiche rapide** : nom, niveau, PV actuels, maximum et temporaires, CA, états, emplacements de sorts.
- **Lancer de dés** : une expression (`1d20+5`, `4d6kh3`) et la visibilité « Public » ou « Privé » ; c'est le serveur qui lance.
- **Initiative** : ordre, tour en cours, round.
- **Journal public** : jets publics, résultats d'actions, dégâts, soins et états visibles.
- **Documents révélés**.
- **Carte** telle que la voient les joueurs : brouillard appliqué, pions visibles ; les monstres n'ont qu'un état (Indemne, Blessé, À terre), jamais leurs PV.

**Sans séance ouverte** : « Pas de séance en cours » ; la fiche reste accessible.

### 4.2 Vue MJ : ajouter un effet

**Type :** popup · **Pour :** MJ · **Depuis :** « + Ajouter un effet » sur la Vue MJ

- **Cibles** : un ou plusieurs personnages ou créatures.
- **Effet** : un état du SRD (empoisonné, à terre…) ou un effet libre :
  - nom (60 caractères au plus) et description (500) ;
  - déclenchement : début du tour, fin du tour ou aucun ;
  - dés, type de dégâts, durée en rounds ;
  - exemple : « En feu », début du tour, 1d4 de feu, 2 rounds.
- **Visibilité** : case « Cacher cet effet aux joueurs ».
- **Actions** : « Annuler », « Appliquer l'effet ».

Une fois appliqué, l'effet apparaît sur ses cibles et dans le journal ; les joueurs ne le voient que s'il n'est pas caché.

### 4.3 Vue texte de la carte

**Type :** panneau qui remplace la carte · **Pour :** MJ et joueurs · **Depuis :** la Vue MJ et la Vue joueurs

L'alternative textuelle de la carte, indispensable aux lecteurs d'écran.

**Vue MJ**

- Zones : nom et contenu.
- Pions : nom, case, distance en mètres au pion sélectionné.
- Portes : case, ouverte ou fermée.
- Brouillard : zones révélées et zones cachées aux joueurs.
- Gabarits : forme, position, cases couvertes.
- Derniers événements : déplacements, portes ouvertes…

**Interactions** : sélectionner un pion, lire les distances, déplacer un pion en saisissant une case (`C4`).

**Vue joueurs** : seulement les zones, pions, portes et gabarits visibles, et les événements publics.

### 4.4 Gérer la Vue joueurs

**Type :** popup · **Pour :** MJ · **Depuis :** « Ouvrir la vue joueurs » sur la Vue MJ

Pour afficher la Vue joueurs sur un second écran, un projecteur ou une télévision.

- « Créer un lien d'affichage » : le lien n'est affiché qu'une fois, avec « Copier ».
- Affichages actifs : date de création, date d'expiration, dernière utilisation, et « Révoquer » après confirmation (lien partagé par erreur, écran qui ne sert plus).

### 4.5 États de la Vue MJ

**Type :** variantes de la Vue MJ maquettée, qui montre déjà le combat en cours

- **Séance non ouverte** : « Aucune séance en cours » et « Ouvrir une séance ».
- **Hors combat** : pas d'ordre d'initiative ; « Lancer un combat », avec le choix des combattants.
- **Fin de combat** : « Terminer le combat ».
- **Action appliquée** : l'action et son résultat dans le journal, avec « Défaire ».

## 5. Écrans transverses

### 5.1 Bestiaire

**Type :** page · **Pour :** tous · **Adresse :** `/bestiaire`

Les créatures du SRD 5.1, consultables par tous ; le MJ s'en sert aussi pour ses rencontres.

**À gauche** : recherche, filtres (FP, type, taille), résultats avec nom, type, taille et FP.

**À droite, la fiche** : le bloc de statistiques complet (identité, CA, PV et dés de vie, vitesse, caractéristiques, sens, langues, FP et PX, attaques et capacités). Exemple : l'ogre du SRD 5.1, Grand géant chaotique mauvais, CA 11, PV 59 (7d10 + 21), vitesse 12 m, FP 2 (450 PX), massue et javeline.

**Action du MJ** : « Ajouter à une rencontre ».

**Pied de page** : mention d'attribution du SRD 5.1, licence CC BY 4.0.

### 5.2 À propos et mentions légales

**Type :** page · **Pour :** tous · **Adresse :** `/a-propos` · **Depuis :** le menu utilisateur et le pied des pages publiques

- Présentation courte du produit et « Compatible 5e édition », sans le nom ni le logo de la marque d'origine.
- Mention d'attribution du SRD 5.1 (CC BY 4.0), fournie par le serveur ; si le contenu est traduit, la mention le dit.
- Licences : icônes Lucide (ISC), polices (OFL).
- Lien vers la déclaration d'accessibilité.

### 5.3 Mot de passe oublié et réinitialisation

**Type :** deux pages · **Pour :** visiteurs · **Adresse :** `/mot-de-passe-oublie`

**Demande**

- Titre « Mot de passe oublié ? », courte explication, champ e-mail, « Envoyer le lien », retour à la connexion.
- Toujours le même message, que le compte existe ou non : « Si un compte correspond à cette adresse, un e-mail de réinitialisation vient de lui être envoyé. »

**Réinitialisation**, depuis le lien reçu par e-mail

- Nouveau mot de passe (12 caractères au moins), confirmation, jauge de solidité comme à l'inscription, « Réinitialiser ».
- États : mot de passe trop court, confirmation différente, lien invalide ou expiré (avec « Demander un nouveau lien »).

**Paramètres** : vérifier que la page existante permet de changer de mot de passe et de supprimer son compte ; la suppression redemande le mot de passe.

### 5.4 Page introuvable et erreur

- **404** : « Cette page n'existe pas », avec « Retourner à mes campagnes ».
- **Erreur générale** : « Quelque chose s'est mal passé », avec « Réessayer ».

## 6. Règles communes

### 6.1 Navigation

Les pages principales gardent la barre supérieure : logo, Campagnes, Personnages, Bestiaire, menu utilisateur. La préparation a sa propre navigation latérale.

### 6.2 Accessibilité (WCAG 2.2 AA)

- Tout se fait au clavier, avec un focus visible.
- Chaque champ a un libellé.
- Contrastes suffisants ; aucune information n'est portée par la seule couleur.
- Chaque popup est nommée par son titre, a un bouton de fermeture et se ferme avec Échap ; à la fermeture, le focus revient sur le bouton qui l'a ouverte.
- Zoom à 200 % sans perte de contenu.
- `prefers-reduced-motion` est respecté.
- La carte a une alternative textuelle (voir 4.3), et chaque action au glisser-déposer a une alternative sans glisser.

### 6.3 Informations cachées

La Vue joueurs et l'écran du joueur ne reçoivent jamais :

- le calque MJ ;
- les zones sous le brouillard ;
- les notes privées ;
- les jets cachés ;
- les PV exacts des monstres ;
- les documents non révélés.

Les masquer à l'écran ne suffit pas : ces données ne doivent pas être envoyées aux joueurs.

### 6.4 États des écrans

Chaque écran qui lit ou modifie des données prévoit : chargement, affichage normal, absence de données, erreur, confirmation d'une action. Un message d'erreur dit ce qui s'est passé et, si possible, comment continuer.

### 6.5 Règles du jeu

- Les personnages, monstres, sorts, équipements et combats viennent du SRD 5.1 et du moteur de règles ; aucun écran ne refait un calcul.
- Distances en mètres, cases de 1,5 m.
