# Composants de l'application web

Cette page décrit les composants de la charte graphique (`docs/charte-graphique.pdf`, page 2) : le bouton, le champ de texte et le pion, ainsi que les briques communes des formulaires (champ mot de passe, liste de choix, fenêtre de dialogue), la liste de détails et l'avatar. Elle s'adresse à toute personne qui écrit un écran.

**La règle** : un écran n'écrit jamais son propre bouton, son propre champ ni son propre pion. Il utilise ces composants, qui portent une fois pour toutes l'accessibilité (WCAG 2.2 AA) et les couleurs de la charte.

## Les fichiers

| Fichier                                              | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/components/Button.tsx`                 | Le bouton.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `apps/web/src/components/TextField.tsx`              | Le champ de texte.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `apps/web/src/components/TextAreaField.tsx`          | Le champ de texte sur plusieurs lignes (notes, descriptions, documents).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `apps/web/src/components/PasswordField.tsx`          | Le champ mot de passe, avec son bouton « Afficher ».                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `apps/web/src/components/SelectField.tsx`            | Une liste de choix (`select`) avec son libellé, pour les filtres.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `apps/web/src/components/Avatar.tsx`                 | Le rond aux initiales d'un compte ou d'un personnage, décoratif.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `apps/web/src/components/Dialog.tsx`                 | La fenêtre de dialogue modale.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `apps/web/src/components/FormDialog.tsx`             | Un formulaire dans une fenêtre de dialogue, avec « Annuler ».                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `apps/web/src/views/fields.tsx`                      | Les champs saisis sur plusieurs écrans, réglés une fois : adresse, pseudo, code d'invitation, mots de passe.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `apps/web/src/components/Form.tsx`                   | Le formulaire vérifié par son ViewModel, sans la validation du navigateur.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `apps/web/src/components/FormAlert.tsx`              | Le message d'erreur de tout un formulaire.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `apps/web/src/components/useRequestedFocus.ts`       | Le hook qui déplace le focus là où le ViewModel le demande.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `apps/web/src/components/DetailList.tsx`             | Une liste de paires libellé et valeur.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `apps/web/src/components/LanternLogo.tsx`            | Le symbole de Lanterne, en SVG, qui prend la couleur du texte.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `apps/web/src/components/Token.tsx`                  | Le pion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `apps/web/src/components/dice/DiceOverlay.tsx`       | Le calque des dés en 3D : charge `diceScene.ts` (three.js) au premier jet, décoratif et `aria-hidden`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `apps/web/src/components/dice/diceShapes.ts`         | Les polyèdres des dés (d4 à d20, d10 en trapézoèdre), leurs faces et leur sens de lecture.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `apps/web/src/components/dice/diceScene.ts`          | La scène three.js : textures des faces, course, rebonds et rotation qui finit sur la face du résultat.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `apps/web/src/views/PageHeader.tsx`                  | L'en-tête d'un écran : icône, surtitre, `h1`, introduction et actions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `apps/web/src/components/tokenLabels.ts`             | Les types du pion, ses initiales et son nom accessible, sans React.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `apps/web/src/views/stayInApp.ts`                    | Garde un lien interne dans l'application (clic simple), en laissant Ctrl, Maj et le clic du milieu au navigateur.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `apps/web/src/views/scene/SceneMap.tsx`              | La carte d'une scène et sa vue texte (`textView="details"` : repliable sous la carte).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `apps/web/src/views/scene/MapCanvas.tsx`             | Le plateau dessiné avec react-konva (cases, brouillard, zones, décor, murs, portes, pions) et sa barre de zoom ; le canvas est `aria-hidden`, le plateau porte un libellé `role="img"`. Avec une `interaction`, les pions se glissent, se déplacent en cliquant le pion puis la case, ou se visent au clavier, avec l'aperçu de la case visée ; le menu d'actions n'existe que si `menuFor` est fourni. En édition, un `pointer` (outils Mur et Porte) remplace le clic sur une case : la carte marque le coin ou le bord survolé, dessine l'aperçu du mur avec sa longueur, et transmet l'appui, le relâchement et l'annulation (Échap, clic droit) au ViewModel. Un `stroke` (outils Zone, Brouillard, Pion et Mesure) transmet le début du geste, chaque case traversée et la fin. |
| `apps/web/src/views/scene/mapGeometry.ts`            | La géométrie pure de la carte : cases carrées et hexagonales, contour des zones, zoom et cadrage.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `apps/web/src/views/scene/mapPalette.ts`             | Les variables de la charte utilisées par la carte, résolues en couleurs pour le canvas et relues au changement de thème.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `apps/web/src/views/scene/TokenMenu.tsx`             | Le menu d'actions d'un pion (motif ARIA `menu`, groupes, éléments grisés avec leur raison en description), placé à côté du pion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `apps/web/src/views/scene/tokenProps.ts`             | La conversion d'un pion de la carte en props du composant `Token`, commune à la carte et à sa vue texte.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `apps/web/src/views/table/DiceRoller.tsx`            | Le lanceur de dés de la table : expression, plateau de dés qui la compose (sans lancer), visibilité, dernier jet.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `apps/web/src/views/table/JournalPanel.tsx`          | Le journal de la partie, groupé par tour, une icône par type d'événement, le détail par cible et le badge « MJ seulement » sur ce que les joueurs ne voient pas.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `apps/web/src/views/table/GmPanels.tsx`              | Les panneaux de la table du MJ : initiative (effets), actions en attente, « Faire agir » (le tour de la créature), effets, documents.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `apps/web/src/views/character/SheetDialogs.tsx`      | Les fenêtres de la fiche : repos court, repos long et correction des PV ; les deux fenêtres de repos servent aussi à « Ma fiche » sur l'écran de partie.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `apps/web/src/views/table/CombatControls.tsx`        | « Lancer un combat », avec sa fenêtre de choix des combattants.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `apps/web/src/views/preparation/PlayersSection.tsx`  | La section « Joueurs et invitations », et `ConfirmDialog`, la fenêtre de confirmation d'une action destructrice (texte qui reçoit le focus, bouton `danger`, erreur du serveur affichée dans la fenêtre).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `apps/web/src/views/table/GmMapText.tsx`             | La vue texte de la carte côté MJ : pions avec case et distance au pion choisi, zones, portes, brouillard, gabarits et derniers événements (déplacements, portes).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `apps/web/src/views/preparation/SessionControls.tsx` | L'en-tête de la préparation : « Ouvrir la Vue MJ », séance en cours, « Ouvrir une séance » ou « Clore la séance ».                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `apps/web/src/views/preparation/MapsSection.tsx`     | La liste des cartes de la préparation et la fenêtre « Créer une carte ».                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `apps/web/src/views/character/ChoiceFieldset.tsx`    | Un groupe de choix d'options (cases ou boutons radio, avec le nombre restant), commun à la création et à la montée de niveau.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `apps/web/src/views/PasswordStrengthMeter.tsx`       | La jauge de robustesse d'un nouveau mot de passe et ses conseils, qui conseillent sans bloquer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `apps/web/src/viewModels/fieldErrorMessages.ts`      | La traduction d'un code d'erreur de l'API en message (`describeFieldError`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `apps/web/src/theme/components.css`                  | Les styles des composants et du cadre de la carte, uniquement à partir des variables de la charte ([theme.md](theme.md)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Les composants ne dépendent ni du Model ni des ViewModels : ils reçoivent tout par leurs props. Une View les utilise, et c'est son ViewModel qui prépare leurs valeurs (le message d'erreur traduit, l'état de santé d'une créature).

## Les motifs de mise en page

Classes communes de `components.css`, à utiliser avant d'écrire un style propre à un écran :

| Classe                                                                                       | Rôle                                                                                                       |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `page`, `page--narrow`, `page--wide`                                                         | Le conteneur d'un écran : centré, 76rem (46rem étroit), ou toute la largeur (table, éditeur).              |
| `page-header` et ses `__text`, `__eyebrow`, `__title`, `__description`, `__actions`          | L'en-tête d'un écran : surtitre, `h1`, introduction, actions alignées à droite (dessous sur mobile).       |
| `card`, `card--flat`, `card--accent`, `card__header`, `card__title`                          | Une carte : fond `bg/surface`, bordure décorative, ombre légère ; titre de carte en Lora 1.25rem.          |
| `section-title`                                                                              | Un petit titre de groupe, en capitales, couleur `text/muted`.                                              |
| `row-list`, `row`, `row__main`, `row__title`, `row__meta`, `row__aside`                      | Une liste de lignes séparées par un filet, avec un texte principal, des détails et des actions.            |
| `segmented`                                                                                  | Un groupe de boutons bascule (`pressed`), comme les filtres de « Mes campagnes ».                          |
| `empty-state`                                                                                | Un état vide : cadre en tirets, message et lien vers l'action utile.                                       |
| `toolbar`                                                                                    | Une rangée d'actions qui passe à la ligne.                                                                 |
| `badge`, `badge--accent`, `badge--ally`, `badge--success`, `badge--warning`, `badge--danger` | Une pastille ; une icône Lucide peut la précéder, l'information reste écrite.                              |
| `page-header__lead`, `page-header__icon`                                                     | L'icône décorative de l'en-tête, dans une pastille `accent-soft`, posée par `PageHeader`.                  |
| `callout`, `callout--danger`                                                                 | Un encadré : information (bleu allié) ou conséquence d'une action destructrice (rouge danger).             |
| `form-actions`                                                                               | La rangée d'actions au bas d'une carte, sous un filet : action principale d'abord, « Annuler » en `ghost`. |

**L'en-tête de page** (`views/PageHeader.tsx`) pose ces classes : `title`, et en option `eyebrow`, `description`, `icon` (une icône Lucide, décorative) et `actions`. Le `h1` a `tabIndex={-1}` pour recevoir le focus après une navigation ; `headingRef` le donne à la View qui doit le focaliser elle-même.

**La région de statut** (`route-status`) est un bandeau en haut de la page, dans le flux : il reste affiché jusqu'au message suivant et ne recouvre jamais l'élément qui a le focus (WCAG 2.4.11). Vide, il est masqué visuellement mais reste dans l'arbre d'accessibilité, pour que le premier message soit annoncé.

## Le bouton

```tsx
<Button onClick={save}>Enregistrer</Button>
<Button variant="secondary" onClick={cancel}>Annuler</Button>
<Button type="submit" isLoading={isSending}>Se connecter</Button>
<Button icon={Trash2} label="Supprimer le pion" onClick={remove} />
<Button variant="secondary" pressed={isOn} onClick={toggle}>Afficher la grille</Button>
```

| Prop        | Rôle                                                                                                                                                                                                                               |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variant`   | `primary` (par défaut, l'action principale, fond accent), `secondary` (fond `bg/raised`, bordure), `ghost` (texte accent sans fond, action tertiaire) ou `danger` (texte et bordure `state/danger`, pour une action destructrice). |
| `isLoading` | L'action est en cours : annoncée, les clics sont ignorés, mais le bouton **reste focalisable**.                                                                                                                                    |
| `pressed`   | Bouton bascule : état dans `aria-pressed`, montré par le fond accent et une coche.                                                                                                                                                 |
| `icon`      | Une icône Lucide (ADR 0012), décorative, placée avant le texte.                                                                                                                                                                    |
| `label`     | Le nom accessible d'un bouton **icône seule**. Obligatoire dans ce cas, interdit sinon.                                                                                                                                            |
| `disabled`  | Le bouton natif désactivé : rien ne se déclenche, et la touche Tab le saute.                                                                                                                                                       |

- C'est toujours un vrai `<button>`, jamais une `div` cliquable. Il vaut `type="button"` par défaut : un bouton posé dans un formulaire ne l'envoie pas par accident. Pour envoyer, `type="submit"`.
- **Un bouton icône seule sans `label` ne compile pas** : le typage rend le nom accessible obligatoire (WCAG 4.1.2). Un bouton avec texte ne peut pas prendre de `label`, qui remplacerait son texte pour les lecteurs d'écran (WCAG 2.5.3).
- **En cours plutôt que désactivé** : `disabled` retire le bouton de la navigation au clavier, et le focus serait perdu au milieu de l'envoi. `isLoading` pose `aria-busy` et `aria-disabled`, ignore les clics et empêche l'envoi du formulaire, sans retirer le focus. Le message « Chargement en cours » est annoncé par une région `role="status"`, présente dès que le bouton reçoit la prop `isLoading` : une région ajoutée en même temps que son texte n'est pas toujours annoncée.
- **Taille** : 44 px de haut (`--control-height`) et au moins 44 px de large (`--target-min-size`), le minimum web de la charte, au-delà des 24 px de WCAG 2.5.8. Un bouton icône seule est carré, 44 × 44 px.
- **Un lien peut prendre l'apparence d'un bouton** (`button button--secondary`, par exemple « Créer un compte ») : `.button` retire le soulignement. Il reste un lien pour les lecteurs d'écran, puisqu'il mène à une autre page.
- **Pressé** : un bouton avec texte affiche une coche en plus du fond accent, pour que l'état ne repose pas sur la couleur seule (WCAG 1.4.1). Un bouton icône seule garde son icône ; son état passe par le fond et `aria-pressed`.
- L'icône qui tourne pendant le chargement s'arrête avec `prefers-reduced-motion` (règle globale de `base.css`).

## Le champ de texte

```tsx
<TextField
  label="Adresse e-mail"
  type="email"
  autoComplete="email"
  required
  value={email}
  onChange={setEmail}
  error={emailError}
/>
```

| Prop          | Rôle                                                                                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`       | Le libellé, toujours visible et relié au champ (WCAG 1.3.1 et 3.3.2).                                                                                      |
| `value`       | La valeur, tenue par le ViewModel.                                                                                                                         |
| `onChange`    | Reçoit la nouvelle valeur (une chaîne), pas l'événement.                                                                                                   |
| `type`        | `text` (par défaut), `email`, `password`, `search`, `tel` ou `url`.                                                                                        |
| `required`    | Pose l'attribut `required`, annoncé par les lecteurs d'écran, et écrit « (obligatoire) » dans le libellé.                                                  |
| `help`        | Une aide sous le champ, dans sa description accessible.                                                                                                    |
| `error`       | Le message d'erreur, **déjà traduit** par le ViewModel. `null` ou absent : pas d'erreur.                                                                   |
| `ref`         | Le champ `<input>` lui-même, pour que l'écran y déplace le focus. Avec React 19, `ref` est une simple prop.                                                |
| `describedBy` | Les identifiants d'éléments placés hors du champ qui le décrivent aussi (la jauge et les conseils du mot de passe). Ils sont lus entre l'aide et l'erreur. |
| `action`      | Un bouton placé dans le champ, à droite (le « Afficher » de `PasswordField`).                                                                              |

Les autres attributs d'un `<input>` passent tels quels, en particulier `autoComplete`, obligatoire sur les données personnelles (WCAG 1.3.5 : `email`, `username`, `current-password`, `new-password`).

- **Apparence de la charte** : libellé en 14 px semi-gras (`--font-size-label`), plus petit que le texte saisi ; champ de 48 px de haut (`--control-height`), coins arrondis `--radius-medium`.
- **Pas de placeholder** : le typage le refuse. Un placeholder disparaît dès qu'on tape et son contraste est faible : une indication va dans `help`, toujours visible.
- L'aide et l'erreur sont reliées au champ par `aria-describedby` ; en erreur, le champ porte `aria-invalid="true"`.
- **L'erreur ne passe pas par la couleur seule** (WCAG 1.4.1) : une icône, un texte, et une bordure plus épaisse.
- « (obligatoire) » est masqué aux lecteurs d'écran, qui annoncent déjà l'attribut `required` : il n'est pas lu deux fois.
- Chaque champ a ses propres identifiants (`useId`) : plusieurs champs sur une page ne se mélangent pas leurs descriptions.
- **Le focus après l'envoi est l'affaire de l'écran** : un message d'erreur qui apparaît n'est pas annoncé de lui-même. Quand l'envoi échoue, l'écran déplace le focus sur le premier champ en erreur, dont la description est alors lue (WCAG 3.3.1). Il reçoit le champ par `ref`. Exemple : l'écran de connexion ([architecture-web.md](architecture-web.md#erreurs)).

### Le texte sur plusieurs lignes

`TextAreaField` a les mêmes props que `TextField` (`label`, `value`, `onChange`, `required`, `help`, `error`, `ref`), sans `type` ni `action`, et avec `rows` (4 par défaut). Il est fait pour les notes, descriptions et documents de la préparation.

- Le champ se redimensionne en hauteur seulement (`resize: vertical`) : l'élargir casserait la mise en page sur un petit écran (WCAG 1.4.10).
- La longueur maximale n'est **pas** posée en `maxLength` sur le champ : le navigateur couperait le texte collé sans prévenir. Le ViewModel compare la longueur à celle du contrat et affiche « Au plus _max_ caractères. » sous le champ.

### Les messages d'erreur

L'API ne renvoie jamais de phrase, seulement un code et ses paramètres (`FieldError`, ADR 0008). Le ViewModel traduit le code avec `describeFieldError` :

| Code            | Message                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| `required`      | Ce champ est obligatoire.                                                                               |
| `too_short`     | Au moins _min_ caractères. (sans `min` : Valeur trop courte.)                                           |
| `too_long`      | Au plus _max_ caractères. (sans `max` : Valeur trop longue.)                                            |
| `already_taken` | Ce pseudo est déjà utilisé. / Cette adresse e-mail est déjà utilisée. / Cette valeur est déjà utilisée. |
| autre code      | Valeur invalide.                                                                                        |

- Un code inconnu donne un message générique, **jamais le code lui-même** ni un texte venu de l'API.
- `required` sert aussi aux vérifications faites par le ViewModel avant l'envoi : le même code donne le même message, que l'erreur vienne de l'écran ou de l'API.
- Le contrat ne fixe pas encore la liste complète des codes : quand une route en documente un nouveau, on l'ajoute ici, dans `fieldErrorMessages.ts` et dans son test.

### Les champs communs à plusieurs écrans

Un champ saisi sur plusieurs écrans est réglé une seule fois dans `views/fields.tsx`, pour qu'il ait partout le même libellé, le même `name` et les mêmes aides du navigateur. L'écran ne donne que la valeur, `onChange`, l'erreur et la `ref` :

```tsx
<UsernameField ref={usernameRef} value={username} onChange={setUsername} error={usernameError} />
```

| Champ                  | Écrans                                 | Réglages                                                                                                                                                |
| ---------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EmailField`           | Connexion, inscription                 | `type="email"`, `autoComplete="email"`.                                                                                                                 |
| `UsernameField`        | Inscription, profil                    | `autoComplete="username"`, sans majuscule automatique ni correcteur, les règles du pseudo en aide.                                                      |
| `InvitationCodeField`  | Mes campagnes, rejoindre               | `autoCapitalize="characters"`, sans remplissage automatique ni correcteur : ce n'est pas un mot.                                                        |
| `CurrentPasswordField` | Paramètres (mot de passe, suppression) | `PasswordField`, « Mot de passe actuel », `autoComplete="current-password"`.                                                                            |
| `NewPasswordField`     | Paramètres                             | `PasswordField`, « Nouveau mot de passe », `autoComplete="new-password"`, les règles de longueur en aide (`PASSWORD_HELP`, commune avec l'inscription). |

Ils sont dans `views/` et non dans `components/` : `UsernameField` affiche l'aide de `usernameRules`, un ViewModel, et un composant de la charte n'importe pas de ViewModel. Les réglages qu'ils fixent ne peuvent pas être remplacés par l'écran (le typage les retire des props).

## Le formulaire

```tsx
useRequestedFocus(focusRequest, { email: emailRef, form: alertRef });

<FormAlert ref={alertRef} message={formError} />
<Form className="stack" onSubmit={submit}>
  <EmailField ref={emailRef} value={email} onChange={setEmail} error={emailError} />
  <Button type="submit" isLoading={isSubmitting}>
    Se connecter
  </Button>
</Form>
```

- **`Form`** pose `noValidate` et empêche le rechargement de la page : `onSubmit` est appelé sans argument, au clic comme avec Entrée. La validation du navigateur est désactivée parce que ses bulles disparaissent seules et sont mal annoncées par les lecteurs d'écran, alors que le ViewModel affiche chaque erreur sous son champ (WCAG 3.3.1).
- **`FormAlert`** affiche le message de tout le formulaire, et rien sans message. `role="alert"` l'annonce dès qu'il apparaît ; `tabIndex={-1}` permet d'y mettre le focus sans l'ajouter à l'ordre de tabulation. Il porte la classe globale `.error-alert` ; l'écran lui donne sa marge par `className`.
- **`useRequestedFocus(focusRequest, cibles)`** déplace le focus sur la cible de chaque **nouvelle** demande du ViewModel (`{ target: 'email' }`, `{ target: 'form' }`…). Une demande n'est suivie qu'une fois : le focus n'est jamais repris pendant la saisie, même quand la View se met à jour. Les cibles sont les `ref` de l'écran : `{ email: emailRef, password: passwordRef, form: alertRef }`.

## Le champ mot de passe

```tsx
<PasswordField
  label="Mot de passe actuel"
  autoComplete="current-password"
  value={value}
  onChange={setValue}
/>
```

- Un `TextField` en `type="password"`, avec un bouton « Afficher » dans le champ (prop `action`). Afficher le mot de passe aide à éviter une faute de frappe, et à le saisir sans le mémoriser (WCAG 3.3.8).
- Le bouton s'appelle « Afficher : Mot de passe actuel », puis « Masquer : Mot de passe actuel » : son nom commence par son texte visible (WCAG 2.5.3) et dit de quel champ il s'agit, quand une page en a plusieurs. C'est un `type="button"` : il n'envoie jamais le formulaire.
- Le champ n'a ni correcteur ni majuscule automatique : un mot de passe affiché en clair ne doit pas partir vers un service de correction.

## La liste de choix

```tsx
<SelectField label="Taille" value={size} options={SIZE_OPTIONS} onChange={setSize} />
```

- Un vrai `select` relié à son `label` (WCAG 1.3.1, 4.1.2) : le clavier, la recherche par lettre et la liste du système viennent du navigateur, y compris sur mobile.
- Il prend le style du champ de texte (`field`, `field__input`).
- Changer de valeur ne change pas de page ni ne déplace le focus (WCAG 3.2.2) : sur le bestiaire, les résultats se mettent à jour et leur nombre est annoncé dans la région de statut.
- Les options viennent du ViewModel, avec une première option « tous » (`value: 'all'`) quand le filtre est facultatif.

## La fenêtre de dialogue

```tsx
{isOpen && (
  <FormDialog title="Supprimer mon compte ?" description="…" onClose={close} initialFocus={passwordRef} … >
    <CurrentPasswordField ref={passwordRef} … />
  </FormDialog>
)}
```

- **`Dialog`** est un `<dialog>` ouvert avec `showModal()` : le reste de la page devient inerte, le focus ne peut pas en sortir. Il est nommé par son titre (`h2`) et décrit par son texte.
- **Focus** : à l'ouverture, il va sur l'élément `initialFocus` (le premier champ) ; à la fermeture, il revient sur l'élément qui avait le focus avant l'ouverture, en général le bouton qui l'a ouverte (WCAG 2.4.3).
- **Échap** ferme la fenêtre, comme la demande de fermeture du navigateur (événement `cancel`) : les deux appellent `onClose`. C'est le ViewModel qui décide de fermer, et il refuse pendant un envoi.
- La fenêtre n'existe dans le DOM que lorsqu'elle est ouverte : l'écran l'affiche avec `{isOpen && …}`.
- **`FormDialog`** y ajoute le message d'erreur du formulaire (`FormAlert`), le formulaire (`Form`), le bouton d'envoi (`danger` pour une action destructrice) et « Annuler ».
- jsdom ne connaît pas `showModal` : `tests/setup.ts` l'imite (attribut `open`). Le fond inerte se vérifie donc à la main, dans un navigateur.
- **`ConfirmDialog`** (`views/preparation/PlayersSection.tsx`) confirme une action destructrice (retirer un membre, supprimer une rencontre ou la campagne) : le focus va sur le texte qui explique la conséquence (`<p tabIndex={-1}>`), et `onConfirm` renvoie le message d'erreur du serveur, affiché dans la fenêtre, ou `null` pour la fermer.

## La liste de détails

```tsx
<DetailList
  details={[
    { term: 'MJ', value: preview.gm.username },
    { term: 'Joueurs', value: preview.playerCount },
  ]}
/>
```

- Une liste de description (`dl`, `dt`, `dd`) : un lecteur d'écran annonce chaque valeur avec son libellé (WCAG 1.3.1).
- Les deux-points sont ajoutés par le CSS (`.detail-list__term::after`), hors du texte du libellé.
- Chaque libellé doit être unique dans la liste : il sert de clé React.
- Une valeur longue (adresse e-mail, nom de campagne de 60 caractères) passe à la ligne au lieu de déborder (WCAG 1.4.10).

## L'avatar

```tsx
<Avatar name={user.username} size="large" />
<Avatar name={character.name} tone="ally" />
```

- Les initiales du nom, calculées comme celles du pion (`tokenInitials` : la première lettre du premier et du dernier mot, ou les deux premières lettres d'un mot seul).
- **Décoratif** : il porte `aria-hidden="true"`, le nom est toujours écrit à côté (titre du profil, nom du personnage, bouton du menu du compte).
- Trois tailles (`small` dans la barre, `medium` par défaut, `large` en tête du profil) et deux tons : `accent` pour un compte, `ally` (bleu des alliés) pour un personnage, comme le pion.

## Le logo

```tsx
<Link to="/campagnes" className={styles.brand}>
  <LanternLogo className={styles.brandLogo} />
  <span className={styles.brandName}>Lanterne</span>
</Link>
```

- Le symbole de la charte, dessiné en SVG dans la page plutôt qu'en `<img>` : son corps prend **la couleur du texte** (`currentColor`). Il est accent sur la barre claire, clair sur un fond sombre, foncé sur le fond accent de la palette « table de jeu ». Un `<img>` garde ses couleurs écrites en dur, et le logo parchemin de `assets/Logo.svg` disparaît sur un fond clair.
- La flamme garde `--brand-flame` (`.lantern-logo__flame`). La charte la veut décorative : le symbole reste lisible sans elle.
- Il est **décoratif** (`aria-hidden`) : le nom « Lanterne » est toujours écrit à côté.
- Sa taille vient de l'écran, par `className`.
- `assets/Logo.svg` sert encore au panneau des écrans d'accès. Il pourra passer à `LanternLogo` pour s'adapter lui aussi à la palette « table de jeu ».

## Le pion

```tsx
<Token kind="character" name="Thorin" side="ally" hitPoints={{ current: 20, max: 34 }} />
<Token kind="creature" name="Ogre" side="enemy" healthState="wounded" selected={isSelected} onSelect={select} />
```

| Prop          | Rôle                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `kind`        | `character` (un personnage) ou `creature` (un monstre, un PNJ).                                  |
| `name`        | Le nom complet : les initiales en sont tirées, et il commence le nom accessible.                 |
| `side`        | `ally` (rond) ou `enemy` (carré).                                                                |
| `hitPoints`   | Personnage seulement : `{ current, max }`.                                                       |
| `healthState` | Créature seulement : `unharmed`, `wounded` ou `down`, les valeurs de `HealthState` du contrat.   |
| `selected`    | Le pion est sélectionné : second anneau, et état annoncé.                                        |
| `onSelect`    | Rend le pion sélectionnable : c'est alors un bouton, au clavier (Entrée, Espace) et à la souris. |

- **Le camp se lit à la forme**, pas seulement à la couleur : rond pour un allié, carré pour un ennemi (règle de la charte, WCAG 1.4.1).
- **Nom accessible complet** : « Thorin, allié, 20 PV sur 34 », « Ogre, ennemi, blessé ». Les initiales affichées sont masquées aux lecteurs d'écran.
- **Une créature n'a jamais de PV** : le typage refuse `hitPoints` sur une créature. La vue joueurs ne reçoit que son état approximatif (projection par spectateur), et le pion ne peut donc pas en afficher davantage, même par erreur. Le test vérifie aussi que le type des états reste celui du contrat.
- **Initiales** : les deux premières lettres d'un nom d'un seul mot (« Ogre » → OG), sinon la première lettre du premier et du dernier mot (« Arwen du Nord » → AN).
- **Sélection** : avec `onSelect`, le pion est un `<button>` qui porte `aria-pressed`. Sans `onSelect`, c'est une image (`role="img"`) qui n'est pas focalisable ; s'il est sélectionné, « sélectionné » est ajouté à son nom.
- **Le second anneau** de la sélection est en `text/primary`, au-delà de l'anneau de focus : un pion à la fois focalisé et sélectionné montre les deux.
- Contrastes : `text/on-accent` sur `team/ally` (6,12:1 en clair, 8,76:1 en table de jeu) et sur `team/enemy` (6,54:1 et 7,95:1).

## Tests

| Fichier                                | Ce qui est vérifié                                                                                                                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/tests/Button.test.tsx`            | `type="button"`, variantes, clic, Entrée et Espace, désactivé ignoré et sauté par Tab, chargement (annonce, clics ignorés, focus gardé, formulaire non envoyé), icône seule, bascule. |
| `src/tests/TextField.test.tsx`         | Libellé relié, champ obligatoire, aide et erreur dans la description, `aria-invalid`, icône d'erreur, identifiants distincts, saisie, `autoComplete`.                                 |
| `src/tests/Token.test.tsx`             | Initiales, noms accessibles, aucun PV pour une créature, états du contrat, forme selon le camp, sélection au clavier.                                                                 |
| `src/tests/fields.test.tsx`            | Les réglages de chaque champ commun : `type`, `name`, `autoComplete`, majuscules et correcteur, aide du pseudo.                                                                       |
| `src/tests/Form.test.tsx`              | `noValidate`, envoi avec Entrée sans rechargement, `FormAlert` absent sans message puis annoncé et focalisable, `useRequestedFocus` une fois par demande.                             |
| `src/tests/PasswordField.test.tsx`     | Masqué par défaut, sans correcteur ; « Afficher » puis « Masquer », nommés d'après le champ ; jamais d'envoi du formulaire ; axe dans les deux états.                                 |
| `src/tests/SelectField.test.tsx`       | Liste nommée par son libellé, valeur choisie transmise, axe.                                                                                                                          |
| `src/tests/Avatar.test.tsx`            | Initiales du nom, masqué aux technologies d'assistance, tailles et tons.                                                                                                              |
| `src/tests/Dialog.test.tsx`            | Fenêtre nommée et décrite, focus à l'ouverture, Échap et demande de fermeture, focus rendu au bouton d'ouverture ; `FormDialog` : envoi avec Entrée, « Annuler », erreur, axe.        |
| `src/tests/DetailList.test.tsx`        | Chaque valeur avec son libellé, dans l'ordre, et axe.                                                                                                                                 |
| `src/tests/fieldErrorMessages.test.ts` | Chaque code, ses paramètres, et un code inconnu qui ne montre rien de l'API.                                                                                                          |
| `src/tests/diceShapes.test.ts`         | Nombre de faces de chaque dé, faces planes tournées vers l'extérieur, d10 en cerfs-volants, sens de lecture du d4 et des autres dés.                                                  |
| `src/tests/diceAnimation.test.tsx`     | Demande de lancer, aucun lancer sans dé ou réglage coupé, choix gardé, sans effet hors du fournisseur, calque `aria-hidden` qui finit aussitôt sans WebGL.                            |
| `src/tests/themeTokens.test.ts`        | Les styles : taille minimale, variantes, champ en erreur, forme des pions, motifs du brouillard, aucune couleur en dur.                                                               |

- Chaque composant passe **axe dans chaque variante et chaque état, dans les deux palettes** (`src/tests/axeHelpers.ts`). jsdom ne calcule aucun rendu : axe y vérifie la structure et les noms, pas les contrastes, qui sont vérifiés depuis les variables et à la main dans un navigateur ([protocole](../accessibilite/README.md#2-vérifications-manuelles)).
- Les règles de typage (bouton icône sans `label`, champ avec placeholder, créature avec des PV) sont vérifiées par des `@ts-expect-error` : si une règle saute, `pnpm typecheck` échoue.

## Limites connues

- **L'état désactivé** n'est pas défini par la charte : il est rendu par une opacité réduite. À valider et à ajouter à la charte.
- **Le badge d'état** (Indemne, Blessé, Gravement blessé, À terre) et la **case à cocher** de la charte ne sont pas encore des composants. Le contrat ne connaît d'ailleurs que trois états (`unharmed`, `wounded`, `down`) : « Gravement blessé » de la charte n'a pas d'équivalent.
- **Le champ** ne couvre que les saisies d'une ligne et la liste de choix : pas encore de zone de texte.
- La grille de la vue joueurs est un rendu propre à cet écran, pas un composant générique de la charte.
