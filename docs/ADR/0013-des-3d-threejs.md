# ADR 0013 - three.js pour l'animation des dés en 3D

- **Statut** : proposé
- **Date** : 2026-12-09
- **Décideurs** : Vivien, Alexandre, Killian
- **Tâche** : refonte de l'interface web (#16)

## Contexte

Un jet de dés n'affichait que son résultat écrit. L'équipe veut une animation de dés en 3D à chaque jet, où qu'il soit lancé (fiche, table MJ, création, montée de niveau, vue joueurs), avec un dé qui a la forme de son nombre de faces : d4, d6, d8, d10, d12, d20, et deux d10 pour un d100.

Trois contraintes du projet encadrent l'animation :

- **Le serveur fait autorité** : le navigateur ne tire aucun dé. Les dés doivent s'arrêter exactement sur les valeurs renvoyées par le serveur.
- **Accessibilité WCAG 2.2 AA** : l'animation ne doit rien porter que le texte ne dise déjà, et elle doit être coupée quand le système demande moins d'animations (critère 2.3.3).
- **Poids de l'application** : la bibliothèque 3D ne doit pas alourdir le premier chargement.

## Options envisagées

| Option                                             | Avantages                                                                                                                                | Inconvénients                                                                                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **three.js, trajectoire calculée** (sans physique) | Licence MIT ; bibliothèque WebGL de référence ; le dé finit sa course sur la face voulue par construction ; aucune simulation à corriger | Environ 130 ko compressés, à charger à part ; la course est une courbe calculée, pas une vraie collision entre dés              |
| three.js et un moteur physique (cannon-es)         | Rebonds et chocs réalistes                                                                                                               | La face finale est aléatoire : il faut retricher la simulation pour retomber sur la valeur du serveur ; un paquet de plus       |
| Bibliothèque de dés prête (dice-box…)              | Rendu soigné tout fait                                                                                                                   | Tire ses propres valeurs ou demande un mode « résultat imposé » ; textures et thème à adapter à la charte ; licences à vérifier |
| Dés en CSS 3D                                      | Aucune dépendance                                                                                                                        | Seul le d6 est simple ; d10, d12 et d20 en CSS sont très lourds à construire et à éclairer                                      |

## Décision

Nous utilisons **three.js** (licence MIT) avec une **trajectoire calculée**, sans moteur physique :

- Chaque dé part d'un bord de l'écran, rebondit sur une courbe qui s'amortit et tourne sur lui-même. Sa rotation est composée de façon à finir **exactement** sur l'orientation qui place la face du résultat en haut, lisible pour la caméra. Le résultat vient toujours du serveur.
- Les formes sont des polyèdres réguliers ; le d10 est un trapézoèdre pentagonal construit à la main. Le d4 se lit sur le sommet du haut, comme un vrai d4.
- three.js est **chargé à la demande**, au premier jet, par un `import()` dynamique : il n'est pas dans le paquet initial.
- L'animation est **décorative** : le calque est `aria-hidden`, laisse passer les clics (`pointer-events: none`), s'efface à la première touche ou au premier clic, et n'est jamais lancé si `prefers-reduced-motion: reduce` est actif ou si le navigateur n'a pas WebGL 2. Le résultat reste écrit et annoncé par la zone de statut comme avant.
- Un réglage « Animation des dés » dans Paramètres permet de la couper ; le choix est gardé dans le navigateur.

## Conséquences

**Positives**

- Un jet se voit : la forme, le nombre de dés et les dés écartés (avantage, 4d6 en gardant les 3 meilleurs) sont visibles d'un coup d'œil.
- Le serveur reste seul à décider des valeurs ; rien de caché n'est animé côté joueurs, puisque la vue joueurs n'anime que les jets publics qu'elle reçoit déjà.
- Le premier chargement n'est pas alourdi.

**Négatives ou à surveiller**

- Les dés ne se percutent pas entre eux : au-delà d'une douzaine, ils peuvent se croiser en vol. Au-delà de 24 dés, seuls les 24 premiers roulent.
- Le calque est en `position: fixed`, seule exception à la règle qui interdit les éléments fixes (WCAG 2.4.11) ; le test de `themeTokens.test.ts` la nomme et vérifie qu'elle laisse passer les clics.
- La mention de licence MIT de three.js doit rester dans `THIRD_PARTY_NOTICES.md`.

## Références

- three.js : https://threejs.org
- WCAG 2.2, critère 2.3.3 Animation from Interactions : https://www.w3.org/TR/WCAG22/#animation-from-interactions
- WCAG 2.2, critère 2.4.11 Focus Not Obscured (Minimum) : https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum
- `docs/technique/architecture-web.md`, section « L'animation des dés »
