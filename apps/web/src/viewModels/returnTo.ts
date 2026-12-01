const DEFAULT_RETURN_TO = '/campagnes';

/**
 * La page où revenir après la connexion ou l'inscription, lue dans `location.state.returnTo`
 * (posé par la garde de session).
 *
 * Seule une adresse de l'application est acceptée : une adresse d'un autre site, ou qui
 * n'est pas une adresse, renvoie vers `/campagnes`. Sans cette vérification, un lien piégé
 * pourrait rediriger l'utilisateur vers un faux site juste après sa connexion (redirection
 * ouverte, OWASP).
 */
export function getSafeReturnTo(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('returnTo' in state)) {
    return DEFAULT_RETURN_TO;
  }
  const returnTo = state.returnTo;
  if (typeof returnTo !== 'string') {
    return DEFAULT_RETURN_TO;
  }

  try {
    const target = new URL(returnTo, window.location.origin);
    if (target.origin !== window.location.origin) {
      return DEFAULT_RETURN_TO;
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return DEFAULT_RETURN_TO;
  }
}
