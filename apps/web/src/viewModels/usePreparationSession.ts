import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import { campaignPath } from './campaignPaths';
import { tableKeys } from './tableQueries';

export const SESSION_ERROR = 'La séance n’a pas pu être modifiée. Réessayez.';

export interface PreparationSessionState {
  tablePath: string;
  isLoading: boolean;
  openSessionLabel: string | null;
  toggleSession: () => void;
  isPending: boolean;
  error: string | null;
}

export function usePreparationSession(): PreparationSessionState {
  const { campaignId = '' } = useParams();
  const { campaignSessions } = useRepositories();
  const queryClient = useQueryClient();
  const announce = useRouteAnnouncement();

  const sessionsQuery = useQuery({
    queryKey: tableKeys.sessions(campaignId),
    queryFn: () => campaignSessions.listSessions(campaignId, { limit: 5 }),
  });
  const openSession = sessionsQuery.data?.items.find(({ endedAt }) => endedAt === null) ?? null;
  const mutation = useMutation({
    mutationFn: () =>
      openSession === null
        ? campaignSessions.startSession(campaignId)
        : campaignSessions.endSession(campaignId),
    onSuccess: (session) => {
      void queryClient.invalidateQueries({ queryKey: tableKeys.sessions(campaignId) });
      announce(
        session.endedAt === null
          ? `Séance ${session.number} ouverte.`
          : `Séance ${session.number} close.`,
      );
    },
  });

  return {
    tablePath: campaignPath(campaignId),
    isLoading: sessionsQuery.isPending,
    openSessionLabel: openSession === null ? null : `Séance ${openSession.number} en cours`,
    toggleSession: () => {
      if (!mutation.isPending) {
        mutation.mutate();
      }
    },
    isPending: mutation.isPending,
    error: mutation.isError ? SESSION_ERROR : null,
  };
}
