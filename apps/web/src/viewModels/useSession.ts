import { skipToken, useQuery } from '@tanstack/react-query';
import type { CurrentUser } from '../models/api/schema';
import { useRepositories } from '../app/repositoriesContext';

export const currentUserQueryKey = ['session', 'current-user'] as const;
export const signOutReasonQueryKey = ['session', 'sign-out-reason'] as const;

export type SignOutReason = 'logout' | 'account-deleted';

export interface SessionScreenState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: CurrentUser | null;
  error: string | null;
  signOutReason: SignOutReason | null;
}

export function useSession(): SessionScreenState {
  const { session } = useRepositories();
  const query = useQuery({
    queryKey: currentUserQueryKey,
    queryFn: () => session.getCurrentUser(),
  });
  const signOut = useQuery<SignOutReason>({ queryKey: signOutReasonQueryKey, queryFn: skipToken });
  const user = query.data ?? null;

  return {
    isAuthenticated: user !== null,
    isLoading: query.isPending,
    user,
    error: query.isError ? 'Impossible de vérifier la session. Veuillez réessayer.' : null,
    signOutReason: signOut.data ?? null,
  };
}
