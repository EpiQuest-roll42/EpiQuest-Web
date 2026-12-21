# ADR 0017 - Sessions opaques en base et mots de passe hachés avec Argon2id

- **Statut** : proposé
- **Date** : 2026-12-21
- **Décideurs** : Killian
- **Tâche** : P2-03 (#21)

## Contexte

La fiche (bloc 03-B) demande des mots de passe hachés et des sessions sécurisées, selon l'OWASP. Le contrat (ADR 0008) a déjà fixé la forme côté client :

- un cookie `lanterne_session` (`HttpOnly`, `Secure`, `SameSite=Strict`) pour le web ;
- un jeton opaque `Bearer` pour le mobile (`TokenResponse`, que le client « ne doit jamais décoder ») ;
- une déconnexion qui « révoque » la session ;
- un changement de mot de passe qui « invalide toutes les autres sessions et tous les autres jetons ».

Il n'y a pas de route de rafraîchissement dans le contrat. L'issue parlait de « refresh token » : il faut choisir comment une session dure dans le temps.

## Options envisagées

| Option                                              | Avantages                                                                                                                                                        | Inconvénients                                                                                                                                                                                       |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JWT de courte durée et jeton de rafraîchissement    | Pas de lecture en base à chaque requête                                                                                                                          | Un JWT ne se révoque pas avant expiration, donc la révocation demande quand même une table ; route de rafraîchissement absente du contrat ; un JWT se décode, contrairement à ce que dit le contrat |
| **Jeton opaque aléatoire, session stockée en base** | Révocation immédiate (déconnexion, changement de mot de passe) ; conforme au contrat tel qu'il est ; rien à décoder ni à signer, donc pas de clé secrète à gérer | Une lecture en base par requête authentifiée                                                                                                                                                        |

Pour le hachage :

| Option       | Avantages                                                             | Inconvénients                                                                                               |
| ------------ | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| bcrypt       | Très répandu                                                          | Tronque le mot de passe à 72 octets, alors que le contrat accepte 128 caractères ; plus faible face aux GPU |
| **Argon2id** | Premier choix de l'OWASP ; coûteux en mémoire, donc résistant aux GPU | Dépendance native (`@node-rs/argon2`, binaires précompilés pour Linux, musl compris)                        |

## Décision

**Sessions opaques en base et Argon2id.**

- Le jeton est 32 octets aléatoires (`crypto.randomBytes`) en base64url, préfixé de `at_` pour le mobile. La base ne garde que son empreinte SHA-256 : une fuite de la table `sessions` ne permet pas de se connecter.
- Une session indique si elle vient du cookie ou d'un jeton `Bearer`, et n'est acceptée que par ce canal.
- Une session expire après **7 jours sans activité** ou **30 jours après la connexion**, selon ce qui arrive en premier. Une session utilisée se prolonge d'elle-même : c'est ce qui remplace le jeton de rafraîchissement. L'activité est enregistrée au plus une fois par heure.
- Argon2id avec les paramètres minimaux de l'OWASP : 19 Mio de mémoire, 2 passes, 1 fil.

## Conséquences

**Positives**

- La déconnexion et le changement de mot de passe prennent effet tout de suite, sur tous les appareils.
- Le contrat ne change pas.
- Pas de secret de signature à créer, à stocker et à renouveler.

**Négatives ou à surveiller**

- Chaque requête authentifiée lit la session en base (index unique sur `token_hash`).
- Une connexion coûte 19 Mio de mémoire pendant ~10 ms. La limite de débit sur les routes de connexion empêche de saturer le serveur ainsi.
- Les sessions expirées d'un utilisateur sont effacées à sa connexion suivante ; celles d'un utilisateur qui ne revient jamais restent. Un nettoyage périodique sera utile si la table grossit.

## Références

- OWASP, _Password Storage Cheat Sheet_ (Argon2id, m=19456, t=2, p=1)
- OWASP, _Session Management Cheat Sheet_ (jeton aléatoire, expiration d'inactivité et absolue, attributs du cookie)
- `packages/api-contract/openapi.yaml` : `cookieAuth`, `bearerAuth`, `/auth/*`, `/users/me/password`
- `docs/technique/architecture-api.md`, section « Authentification »
