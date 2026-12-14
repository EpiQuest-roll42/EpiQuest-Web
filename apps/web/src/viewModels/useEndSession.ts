import { useQueryClient } from '@tanstack/react-query';
import { currentUserQueryKey, signOutReasonQueryKey, type SignOutReason } from './useSession';

export type { SignOutReason } from './useSession';

export const SIGN_OUT_MESSAGES: Record<SignOutReason, string> = {
  logout: 'Déconnexion effectuée.',
  'account-deleted': 'Compte supprimé.',
};

export function signOutMessageFrom(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('signedOut' in state)) {
    return '';
  }
  const reason = state.signedOut;
  return reason === 'logout' || reason === 'account-deleted' ? SIGN_OUT_MESSAGES[reason] : '';
}

export function useEndSession(): (reason: SignOutReason) => void {
  const queryClient = useQueryClient();

  return (reason) => {
    queryClient.setQueryData(signOutReasonQueryKey, reason);
    queryClient.setQueryData(currentUserQueryKey, null);
    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== currentUserQueryKey[0],
    });
  };
}
