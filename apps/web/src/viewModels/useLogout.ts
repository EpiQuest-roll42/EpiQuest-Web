import { useMutation } from '@tanstack/react-query';
import { useRepositories } from '../app/repositoriesContext';
import { ApiError } from '../models/repositories/ApiError';
import { useEndSession } from './useEndSession';

export const LOGOUT_FAILED_MESSAGE = 'Déconnexion impossible pour le moment. Réessayez.';

export interface LogoutState {
  logout: () => void;
  isLoggingOut: boolean;
  error: string | null;
}

function isAlreadySignedOut(error: unknown): boolean {
  return error instanceof ApiError && error.problem.status === 401;
}

export function useLogout(): LogoutState {
  const { auth } = useRepositories();
  const endSession = useEndSession();
  const mutation = useMutation({
    mutationFn: async () => {
      try {
        await auth.logout();
      } catch (error) {
        if (!isAlreadySignedOut(error)) {
          throw error;
        }
      }
    },
    onSuccess: () => endSession('logout'),
  });

  return {
    logout: () => {
      if (!mutation.isPending) {
        mutation.mutate();
      }
    },
    isLoggingOut: mutation.isPending,
    error: mutation.isError ? LOGOUT_FAILED_MESSAGE : null,
  };
}
