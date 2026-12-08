const DEFAULT_RETURN_TO = '/campagnes';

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
