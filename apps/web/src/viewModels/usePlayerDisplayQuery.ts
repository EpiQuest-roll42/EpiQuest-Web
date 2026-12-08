import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';

export interface PlayerDisplayQueryState<T> {
  data: T | null;
  hasCampaignId: boolean;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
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
  });

  return {
    data: query.data ?? null,
    hasCampaignId: campaignId !== undefined,
    isLoading: enabled && query.isFetching,
    error: query.isError ? errorMessage : null,
    retry: () => {
      void query.refetch();
    },
  };
}
