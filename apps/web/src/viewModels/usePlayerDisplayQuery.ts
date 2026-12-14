import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { ApiError } from '../models/repositories/ApiError';
import { TABLE_REFRESH_MS } from './tableQueries';

export const DISPLAY_LINK_INVALID_MESSAGE =
  "Ce lien d'affichage a expiré ou a été révoqué. Rouvrez l'écran de table depuis l'écran du MJ.";

export interface PlayerDisplayQueryState<T> {
  data: T | null;
  hasCampaignId: boolean;
  isLoading: boolean;
  error: string | null;
  linkInvalid: boolean;
  refreshFailed: boolean;
  retry: () => void;
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.problem.status === 401;
}

export function usePlayerDisplayQuery<T>(
  name: string,
  displayToken: string,
  load: (campaignId: string, displayToken: string) => Promise<T>,
  errorMessage: string,
): PlayerDisplayQueryState<T> {
  const { campaignId } = useParams();
  const enabled = campaignId !== undefined && displayToken !== '';
  const query = useQuery({
    queryKey: [name, campaignId],
    queryFn: async () => {
      if (campaignId === undefined || displayToken === '') {
        throw new Error("La campagne et le jeton d'affichage sont requis.");
      }
      return load(campaignId, displayToken);
    },
    enabled,
    staleTime: 0,
    refetchInterval: (current) => (isUnauthorized(current.state.error) ? false : TABLE_REFRESH_MS),
  });
  const unauthorized = query.isError && isUnauthorized(query.error);

  return {
    data: unauthorized ? null : (query.data ?? null),
    hasCampaignId: campaignId !== undefined,
    isLoading: enabled && query.isPending,
    error: unauthorized
      ? DISPLAY_LINK_INVALID_MESSAGE
      : query.isError && query.data === undefined
        ? errorMessage
        : null,
    linkInvalid: unauthorized,
    refreshFailed: query.isError && !unauthorized && query.data !== undefined,
    retry: () => {
      void query.refetch();
    },
  };
}
