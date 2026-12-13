import { useCallback } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useRepositories } from '../app/repositoriesContext';
import type { CharacterSummary, CurrentUser } from '../models/api/schema';
import { characterSheetPath } from './campaignPaths';
import { useSession } from './useSession';

export const myCharactersQueryKey = ['characters', 'mine'] as const;
export const CHARACTERS_LOAD_ERROR_MESSAGE = 'Impossible de charger vos personnages. Réessayez.';
export const CHARACTERS_LOAD_MORE_ERROR_MESSAGE = 'Impossible de charger la suite. Réessayez.';
export const NO_CAMPAIGN_LABEL = 'Sans campagne';

export interface ProfileCharacter {
  id: string;
  name: string;
  summary: string;
  campaign: string;
  isDraft: boolean;
  sheetPath: string;
}

export interface ProfileScreenState {
  user: CurrentUser | null;
  characters: ProfileCharacter[];
  isLoadingCharacters: boolean;
  charactersError: string | null;
  retryCharacters: () => void;
  hasMoreCharacters: boolean;
  isLoadingMoreCharacters: boolean;
  loadMoreError: string | null;
  loadMoreCharacters: () => void;
}

function characterSummary(character: CharacterSummary): string {
  return [character.species?.name, character.class?.name, `niveau ${character.level}`]
    .filter(Boolean)
    .join(' · ');
}

function toProfileCharacter(character: CharacterSummary): ProfileCharacter {
  return {
    id: character.id,
    name: character.name,
    summary: characterSummary(character),
    campaign: character.campaign?.name ?? NO_CAMPAIGN_LABEL,
    isDraft: character.status === 'draft',
    sheetPath: characterSheetPath(character.id),
  };
}

export function useProfile(): ProfileScreenState {
  const { characters: characterRepository } = useRepositories();
  const { user } = useSession();
  const query = useInfiniteQuery({
    queryKey: myCharactersQueryKey,
    queryFn: ({ pageParam }) =>
      characterRepository.list(pageParam === null ? {} : { cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? null,
  });

  const { fetchNextPage, isFetchingNextPage, refetch } = query;
  const loadMoreCharacters = useCallback(() => {
    if (!isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [fetchNextPage, isFetchingNextPage]);

  return {
    user,
    characters: query.data?.pages.flatMap((page) => page.items.map(toProfileCharacter)) ?? [],
    isLoadingCharacters: query.isPending,
    charactersError:
      query.isError && !query.isFetchNextPageError ? CHARACTERS_LOAD_ERROR_MESSAGE : null,
    retryCharacters: () => void refetch(),
    hasMoreCharacters: query.hasNextPage,
    isLoadingMoreCharacters: isFetchingNextPage,
    loadMoreError: query.isFetchNextPageError ? CHARACTERS_LOAD_MORE_ERROR_MESSAGE : null,
    loadMoreCharacters,
  };
}
