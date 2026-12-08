import { useCallback, useState } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useRepositories } from '../app/repositoriesContext';
import type { CampaignRole, CampaignSummary } from '../models/api/schema';

export const campaignListQueryKey = ['campaigns'] as const;
const LOAD_ERROR_MESSAGE = 'Impossible de charger les campagnes. Veuillez réessayer.';
export const LOAD_MORE_ERROR_MESSAGE = 'Impossible de charger la suite. Veuillez réessayer.';

export type CampaignRoleFilter = 'all' | CampaignRole;

export interface CampaignListScreenState {
  campaigns: CampaignSummary[];
  roleFilter: CampaignRoleFilter;
  setRoleFilter: (filter: CampaignRoleFilter) => void;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMoreError: string | null;
  loadMore: () => void;
}

export function useCampaignList(): CampaignListScreenState {
  const { campaigns: campaignRepository } = useRepositories();
  const queryClient = useQueryClient();
  const [roleFilter, setRoleFilter] = useState<CampaignRoleFilter>('all');
  const [isRefreshRequested, setIsRefreshRequested] = useState(false);
  const query = useInfiniteQuery({
    queryKey: [...campaignListQueryKey, roleFilter],
    queryFn: ({ pageParam }) =>
      campaignRepository.list({
        ...(roleFilter === 'all' ? {} : { role: roleFilter }),
        ...(pageParam === null ? {} : { cursor: pageParam }),
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? null,
  });

  const refresh = useCallback(async () => {
    setIsRefreshRequested(true);
    try {
      await queryClient.invalidateQueries({ queryKey: campaignListQueryKey });
    } finally {
      setIsRefreshRequested(false);
    }
  }, [queryClient]);

  const { fetchNextPage, isFetchingNextPage } = query;
  const loadMore = useCallback(() => {
    if (!isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [fetchNextPage, isFetchingNextPage]);

  return {
    campaigns: query.data?.pages.flatMap((page) => page.items) ?? [],
    roleFilter,
    setRoleFilter,
    isLoading: query.isPending,
    isRefreshing: isRefreshRequested,
    error: query.isError && !query.isFetchNextPageError ? LOAD_ERROR_MESSAGE : null,
    refresh,
    hasMore: query.hasNextPage,
    isLoadingMore: isFetchingNextPage,
    loadMoreError: query.isFetchNextPageError ? LOAD_MORE_ERROR_MESSAGE : null,
    loadMore,
  };
}
