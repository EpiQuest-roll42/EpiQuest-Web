# Composants de l'application web

Cette page décrit les composants de la charte graphique (`docs/charte-graphique.pdf`, page 2) : le bouton, le champ de texte et le pion, ainsi que les briques communes des formulaires et la liste de détails. Elle s'adresse à toute personne qui écrit un écran.

**La règle** : un écran n'écrit jamais son propre bouton, son propre champ ni son propre pion. Il utilise ces composants, qui portent une fois pour toutes l'accessibilité (WCAG 2.2 AA) et les couleurs de la charte.

## Les fichiers

| Fichier                                         | Contenu                                                                                                                   |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/components/Button.tsx`            | Le bouton.                                                                                                                |
| `apps/web/src/components/TextField.tsx`         | Le champ de texte.                                                                                                        |
| `apps/web/src/views/fields.tsx`                 | Les champs saisis sur plusieurs écrans, réglés une fois : `EmailField`, `UsernameField`, `InvitationCodeField`.           |
| `apps/web/src/components/Form.tsx`              | Le formulaire vérifié par son ViewModel, sans la validation du navigateur.                                                |
| `apps/web/src/components/FormAlert.tsx`         | Le message d'erreur de tout un formulaire.                                                                                |
| `apps/web/src/components/useRequestedFocus.ts`  | Le hook qui déplace le focus là où le ViewModel le demande.                                                               |
| `apps/web/src/components/DetailList.tsx`        | Une liste de paires libellé et valeur.                                                                                    |
| `apps/web/src/components/LanternLogo.tsx`       | Le symbole de Lanterne, en SVG, qui prend la couleur du texte.                                                            |
| `apps/web/src/components/ThemeToggle.tsx`       | La bascule de palette (soleil ou lune), construite sur `Button`.                                                          |
| `apps/web/src/components/Token.tsx`             | Le pion.                                                                                                                  |
| `apps/web/src/components/tokenLabels.ts`        | Les types du pion, ses initiales et son nom accessible, sans React.                                                       |
| `apps/web/src/viewModels/fieldErrorMessages.ts` | La traduction d'un code d'erreur de l'API en message (`describeFieldError`).                                              |
| `apps/web/src/theme/components.css`             | Les styles des composants et de la grille joueurs, uniquement à partir des variables de la charte ([theme.md](theme.md)). |

Les composants ne dépendent ni du Model ni des ViewModels : ils reçoivent tout par leurs props. Une View les utilise, et c'est son ViewModel qui prépare leurs valeurs (le message d'erreur traduit, l'état de santé d'une créature).

## Le bouton

```tsx
<Button onClick={save}>Enregistrer</Button>
<Button variant="secondary" onClick={cancel}>Annuler</Button>
<Button type="submit" isLoading={isSending}>Se connecter</Button>
<Button icon={Trash2} label="Supprimer le pion" onClick={remove} />
<Button variant="secondary" pressed={isOn} onClick={toggle}>Palette table de jeu</Button>
```

| Prop        | Rôle                                                                                                 |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| `variant`   | `primary` (par défaut, l'action principale, fond accent) ou `secondary` (fond `bg/raised`, bordure). |
| `isLoading` | L'action est en cours : annoncée, les clics sont ignorés, mais le bouton **reste focalisable**.      |
| `pressed`   | Bouton bascule : état dans `aria-pressed`, montré par le fond accent et une coche.                   |
| `icon`      | Une icône Lucide (ADR 0012), décorative, placée avant le texte.                                      |
| `label`     | Le nom accessible d'un bouton **icône seule**. Obligatoire dans ce cas, interdit sinon.              |
| `disabled`  | Le bouton natif désactivé : rien ne se déclenche, et la touche Tab le saute.                         |

- C'est toujours un vrai `<button>`, jamais une `div` cliquable. Il vaut `type="button"` par défaut : un bouton posé dans un formulaire ne l'envoie pas par accident. Pour envoyer, `type="submit"`.
- **Un bouton icône seule sans `label` ne compile pas** : le typage rend le nom accessible obligatoire (WCAG 4.1.2). Un bouton avec texte ne peut pas prendre de `label`, qui remplacerait son texte pour les lecteurs d'écran (WCAG 2.5.3).
- **En cours plutôt que désactivé** : `disabled` retire le bouton de la navigation au clavier, et le focus serait perdu au milieu de l'envoi. `isLoading` pose `aria-busy` et `aria-disabled`, ignore les clics et empêche l'envoi du formulaire, sans retirer le focus. Le message « Chargement en cours » est annoncé par une région `role="status"`, présente dès que le bouton reçoit la prop `isLoading` : une région ajoutée en même temps que son texte n'est pas toujours annoncée.
- **Taille** : 48 px de haut (`--control-height`), comme les boutons de la charte, et au moins 44 px de large (`--target-min-size`), au-delà du minimum de 24 px de WCAG 2.5.8. Un bouton icône seule est carré, 48 × 48 px.
- **Un lien peut prendre l'apparence d'un bouton** (`button button--secondary`, par exemple « Créer un compte ») : `.button` retire le soulignement. Il reste un lien pour les lecteurs d'écran, puisqu'il mène à une autre page.
- **Pressé** : un bouton avec texte affiche une coche en plus du fond accent, pour que l'état ne repose pas sur la couleur seule (WCAG 1.4.1). Un bouton icône seule garde son icône ; son état passe par le fond et `aria-pressed`.
- L'icône qui tourne pendant le chargement s'arrête avec `prefers-reduced-motion` (règle globale de `base.css`).

## La bascule de palette

```tsx
<ThemeToggle
  isTablePalette={palette === 'table'}
  onToggle={() => choosePalette(palette === 'table' ? 'clair' : 'table')}
/>
```

| Prop             | Rôle                                                                    |
| ---------------- | ----------------------------------------------------------------------- |
| `isTablePalette` | `true` quand la palette « table de jeu » est affichée.                  |
| `onToggle`       | Demande l'autre palette. C'est la mise en page qui change la palette.   |
| `className`      | Une classe ajoutée, pour placer le bouton (par exemple en bas de page). |

- C'est un `Button` icône seule, variante secondaire, utilisé comme bascule : **un soleil** en palette claire, **une lune** en palette « table de jeu », où il est pressé (fond accent).
- **Le nom ne change pas** (« Palette table de jeu ») et l'état est dans `aria-pressed` : un lecteur d'écran annonce « Palette table de jeu, bouton bascule, enfoncé ». Changer à la fois le nom et l'état ferait annoncer deux fois le changement, de deux façons contradictoires.
- **L'état ne passe pas par la seule couleur** (WCAG 1.4.1) : l'icône change de forme.
- L'icône tourne en apparaissant, pendant `--duration-animation` : l'animation disparaît avec `prefers-reduced-motion`.
- Il n'est **pas** placé en `position: fixed` : sur un petit écran, un bouton fixe recouvrirait le champ ou le bouton qui a le focus (WCAG 2.4.11). Dans l'`AuthLayout`, il est dans un `<footer>`, en bas à droite de la page.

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

Les autres attributs d'un `<input>` passent tels quels, en particulier `autoComplete`, obligatoire sur les données personnelles (WCAG 1.3.5 : `email`, `username`, `current-password`, `new-password`).

- **Apparence de la charte** : libellé en 14 px semi-gras (`--font-size-label`), plus petit que le texte saisi ; champ de 48 px de haut (`--control-height`), coins arrondis `--radius-medium`.
- **Pas de placeholder** : le typage le refuse. Un placeholder disparaît dès qu'on tape et son contraste est faible : une indication va dans `help`, toujours visible.
- L'aide et l'erreur sont reliées au champ par `aria-describedby` ; en erreur, le champ porte `aria-invalid="true"`.
- **L'erreur ne passe pas par la couleur seule** (WCAG 1.4.1) : une icône, un texte, et une bordure plus épaisse.
- « (obligatoire) » est masqué aux lecteurs d'écran, qui annoncent déjà l'attribut `required` : il n'est pas lu deux fois.
- Chaque champ a ses propres identifiants (`useId`) : plusieurs champs sur une page ne se mélangent pas leurs descriptions.
- **Le focus après l'envoi est l'affaire de l'écran** : un message d'erreur qui apparaît n'est pas annoncé de lui-même. Quand l'envoi échoue, l'écran déplace le focus sur le premier champ en erreur, dont la description est alors lue (WCAG 3.3.1). Il reçoit le champ par `ref`. Exemple : l'écran de connexion ([architecture-web.md](architecture-web.md#erreurs)).

### Les messages d'erreur

L'API ne renvoie jamais de phrase, seulement un code et ses paramètres (`FieldError`, ADR 0008). Le ViewModel traduit le code avec `describeFieldError` :

| Code                | Message                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------- |
| `required`          | Ce champ est obligatoire.                                                                               |
| `too_short`         | Au moins _min_ caractères. (sans `min` : Valeur trop courte.)                                           |
| `too_long`          | Au plus _max_ caractères. (sans `max` : Valeur trop longue.)                                            |
| `already_taken`     | Ce pseudo est déjà utilisé. / Cette adresse e-mail est déjà utilisée. / Cette valeur est déjà utilisée. |
| `password_required` | Saisissez votre mot de passe actuel.                                                                    |
| autre code          | Valeur invalide.                                                                                        |

- Un code inconnu donne un message générique, **jamais le code lui-même** ni un texte venu de l'API.
- `required` sert aussi aux vérifications faites par le ViewModel avant l'envoi : le même code donne le même message, que l'erreur vienne de l'écran ou de l'API.
- Le contrat ne fixe pas encore la liste complète des codes : quand une route en documente un nouveau, on l'ajoute ici, dans `fieldErrorMessages.ts` et dans son test.

### Les champs communs à plusieurs écrans

Un champ saisi sur plusieurs écrans est réglé une seule fois dans `views/fields.tsx`, pour qu'il ait partout le même libellé, le même `name` et les mêmes aides du navigateur. L'écran ne donne que la valeur, `onChange`, l'erreur et la `ref` :

```tsx
<UsernameField ref={usernameRef} value={username} onChange={setUsername} error={usernameError} />
```

| Champ                 | Écrans                   | Réglages                                                                                           |
| --------------------- | ------------------------ | -------------------------------------------------------------------------------------------------- |
| `EmailField`          | Connexion, inscription   | `type="email"`, `autoComplete="email"`.                                                            |
| `UsernameField`       | Inscription, profil      | `autoComplete="username"`, sans majuscule automatique ni correcteur, les règles du pseudo en aide. |
| `InvitationCodeField` | Mes campagnes, rejoindre | `autoCapitalize="characters"`, sans remplissage automatique ni correcteur : ce n'est pas un mot.   |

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
| `src/tests/ThemeToggle.test.tsx`       | Soleil ou lune selon la palette, `aria-pressed`, nom fixe, icône masquée, clic, Entrée et Espace, axe dans les deux états.                                                            |
| `src/tests/Token.test.tsx`             | Initiales, noms accessibles, aucun PV pour une créature, états du contrat, forme selon le camp, sélection au clavier.                                                                 |
| `src/tests/fields.test.tsx`            | Les réglages de chaque champ commun : `type`, `name`, `autoComplete`, majuscules et correcteur, aide du pseudo.                                                                       |
| `src/tests/Form.test.tsx`              | `noValidate`, envoi avec Entrée sans rechargement, `FormAlert` absent sans message puis annoncé et focalisable, `useRequestedFocus` une fois par demande.                             |
| `src/tests/DetailList.test.tsx`        | Chaque valeur avec son libellé, dans l'ordre, et axe.                                                                                                                                 |
| `src/tests/fieldErrorMessages.test.ts` | Chaque code, ses paramètres, et un code inconnu qui ne montre rien de l'API.                                                                                                          |
| `src/tests/themeTokens.test.ts`        | Les styles : taille minimale, variantes, champ en erreur, forme des pions, motifs du brouillard, aucune couleur en dur.                                                               |

- Chaque composant passe **axe dans chaque variante et chaque état, dans les deux palettes** (`src/tests/axeHelpers.ts`). jsdom ne calcule aucun rendu : axe y vérifie la structure et les noms, pas les contrastes, qui sont vérifiés depuis les variables et à la main dans un navigateur ([protocole](../accessibilite/README.md#2-vérifications-manuelles)).
- Les règles de typage (bouton icône sans `label`, champ avec placeholder, créature avec des PV) sont vérifiées par des `@ts-expect-error` : si une règle saute, `pnpm typecheck` échoue.

## Limites connues

- **L'état désactivé** n'est pas défini par la charte : il est rendu par une opacité réduite. À valider et à ajouter à la charte.
- **Le badge d'état** (Indemne, Blessé, Gravement blessé, À terre) et la **case à cocher** de la charte ne sont pas encore des composants. Le contrat ne connaît d'ailleurs que trois états (`unharmed`, `wounded`, `down`) : « Gravement blessé » de la charte n'a pas d'équivalent.
- **Le champ** ne couvre que les saisies d'une ligne : pas encore de zone de texte ni de liste déroulante.
- La grille de la vue joueurs est un rendu propre à cet écran, pas un composant générique de la charte.
