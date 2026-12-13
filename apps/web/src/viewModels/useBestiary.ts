import { useCallback, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, skipToken, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteStatus } from '../app/routeStatusHooks';
import type { MonsterSummary, Size } from '../models/api/schema';
import {
  formatChallengeRating,
  formatExperience,
  toMonsterSheet,
  type MonsterSheet,
} from './monsterSheet';
import { CREATURE_TYPE_LABELS, SIZE_LABELS, creatureTypeLabel } from './srdLabels';

export const SEARCH_DELAY_MS = 300;
export const SEARCH_MAX_LENGTH = 100;
export const BESTIARY_LOAD_ERROR_MESSAGE = 'Impossible de charger le bestiaire. Réessayez.';
export const BESTIARY_LOAD_MORE_ERROR_MESSAGE = 'Impossible de charger la suite. Réessayez.';
export const MONSTER_LOAD_ERROR_MESSAGE = 'Impossible de charger cette créature. Réessayez.';
export const NO_MONSTER_MESSAGE = 'Aucune créature ne correspond à ces critères.';

export const bestiaryQueryKey = ['srd', 'monsters'] as const;
const attributionQueryKey = ['srd', 'attribution'] as const;

export const ALL = 'all';

export interface BestiaryOption {
  value: string;
  label: string;
}

const CHALLENGE_RANGES = {
  '0-1': { label: '0 à 1', crMin: 0, crMax: 1 },
  '2-4': { label: '2 à 4', crMin: 2, crMax: 4 },
  '5-10': { label: '5 à 10', crMin: 5, crMax: 10 },
  '11-16': { label: '11 à 16', crMin: 11, crMax: 16 },
  '17-30': { label: '17 et plus', crMin: 17, crMax: 30 },
} as const;

type ChallengeRange = keyof typeof CHALLENGE_RANGES;

function isChallengeRange(value: string): value is ChallengeRange {
  return Object.hasOwn(CHALLENGE_RANGES, value);
}

function isSize(value: string): value is Size {
  return Object.hasOwn(SIZE_LABELS, value);
}

export const TYPE_OPTIONS: readonly BestiaryOption[] = [
  { value: ALL, label: 'Tous les types' },
  ...Object.entries(CREATURE_TYPE_LABELS)
    .map(([value, label]) => ({ value, label }))
    .sort((left, right) => left.label.localeCompare(right.label, 'fr')),
];

export const SIZE_OPTIONS: readonly BestiaryOption[] = [
  { value: ALL, label: 'Toutes les tailles' },
  ...Object.entries(SIZE_LABELS).map(([value, label]) => ({ value, label })),
];

export const CHALLENGE_OPTIONS: readonly BestiaryOption[] = [
  { value: ALL, label: 'Tous les FP' },
  ...Object.entries(CHALLENGE_RANGES).map(([value, { label }]) => ({ value, label })),
];

export interface BestiaryResult {
  id: string;
  name: string;
  kind: string;
  challengeRating: string;
  xp: number;
  xpLabel: string;
  isSelected: boolean;
}

export interface BestiaryAttribution {
  text: string;
  license: string;
  licenseUrl: string;
  sourceDocument: string;
  sourceUrl: string;
}

export interface BestiaryScreenState {
  search: string;
  setSearch: (search: string) => void;
  applySearch: () => void;
  type: string;
  setType: (type: string) => void;
  size: string;
  setSize: (size: string) => void;
  challenge: string;
  setChallenge: (challenge: string) => void;
  hasFilters: boolean;
  resetFilters: () => void;
  results: BestiaryResult[];
  isLoading: boolean;
  isUpdating: boolean;
  error: string | null;
  retry: () => void;
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMoreError: string | null;
  loadMore: () => void;
  selectedId: string | null;
  select: (monsterId: string) => void;
  sheet: MonsterSheet | null;
  isSheetLoading: boolean;
  sheetError: string | null;
  retrySheet: () => void;
  attribution: BestiaryAttribution | null;
}

function resultCountMessage(count: number, hasMore: boolean): string {
  if (count === 0) {
    return NO_MONSTER_MESSAGE;
  }
  if (hasMore) {
    return `${count} premières créatures affichées.`;
  }
  return count === 1 ? '1 créature trouvée.' : `${count} créatures trouvées.`;
}

function toResult(monster: MonsterSummary, selectedId: string | null): BestiaryResult {
  return {
    id: monster.id,
    name: monster.name,
    kind: `${creatureTypeLabel(monster.type)} · ${SIZE_LABELS[monster.size]}`,
    challengeRating: formatChallengeRating(monster.challengeRating),
    xp: monster.xp,
    xpLabel: formatExperience(monster.xp),
    isSelected: monster.id === selectedId,
  };
}

export function useBestiary(): BestiaryScreenState {
  const { srd } = useRepositories();
  const [search, setSearchValue] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [type, setTypeValue] = useState<string>(ALL);
  const [size, setSizeValue] = useState<string>(ALL);
  const [challenge, setChallengeValue] = useState<string>(ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hasAsked, setHasAsked] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSubmittedSearch(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const range = isChallengeRange(challenge) ? CHALLENGE_RANGES[challenge] : null;
  const filters = {
    ...(submittedSearch === '' ? {} : { q: submittedSearch.slice(0, SEARCH_MAX_LENGTH) }),
    ...(type === ALL ? {} : { type }),
    ...(isSize(size) ? { size } : {}),
    ...(range === null ? {} : { crMin: range.crMin, crMax: range.crMax }),
  };

  const list = useInfiniteQuery({
    queryKey: [...bestiaryQueryKey, 'list', filters],
    queryFn: ({ pageParam }) =>
      srd.listMonsters({ ...filters, ...(pageParam === null ? {} : { cursor: pageParam }) }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? null,
    placeholderData: keepPreviousData,
  });

  const monster = useQuery({
    queryKey: [...bestiaryQueryKey, 'detail', selectedId],
    queryFn: selectedId === null ? skipToken : () => srd.getMonster(selectedId),
  });
  const sheet = useMemo(() => (monster.data ? toMonsterSheet(monster.data) : null), [monster.data]);

  const attribution = useQuery({
    queryKey: attributionQueryKey,
    queryFn: () => srd.getAttribution(),
    staleTime: Infinity,
  });

  const monsters = list.data?.pages.flatMap((page) => page.items) ?? [];
  const listError = list.isError && !list.isFetchNextPageError;
  const isListSettled = !list.isPending && !list.isPlaceholderData && !listError;
  useRouteStatus(
    hasAsked && isListSettled ? resultCountMessage(monsters.length, list.hasNextPage) : '',
  );

  const { fetchNextPage, isFetchingNextPage, refetch } = list;
  const loadMore = useCallback(() => {
    if (!isFetchingNextPage) {
      setHasAsked(true);
      void fetchNextPage();
    }
  }, [fetchNextPage, isFetchingNextPage]);

  function setSearch(value: string) {
    setHasAsked(true);
    setSearchValue(value.slice(0, SEARCH_MAX_LENGTH));
  }

  function applySearch() {
    setHasAsked(true);
    setSubmittedSearch(search.trim());
  }

  function filterWith(setValue: (value: string) => void): (value: string) => void {
    return (value) => {
      setHasAsked(true);
      setValue(value);
    };
  }

  function resetFilters() {
    setHasAsked(true);
    setSearchValue('');
    setSubmittedSearch('');
    setTypeValue(ALL);
    setSizeValue(ALL);
    setChallengeValue(ALL);
  }

  const source = attribution.data;

  return {
    search,
    setSearch,
    applySearch,
    type,
    setType: filterWith(setTypeValue),
    size,
    setSize: filterWith(setSizeValue),
    challenge,
    setChallenge: filterWith(setChallengeValue),
    hasFilters: search !== '' || type !== ALL || size !== ALL || challenge !== ALL,
    resetFilters,
    results: monsters.map((summary) => toResult(summary, selectedId)),
    isLoading: list.isPending,
    isUpdating: list.isPlaceholderData,
    error: listError ? BESTIARY_LOAD_ERROR_MESSAGE : null,
    retry: () => void refetch(),
    hasMore: list.hasNextPage,
    isLoadingMore: isFetchingNextPage,
    loadMoreError: list.isFetchNextPageError ? BESTIARY_LOAD_MORE_ERROR_MESSAGE : null,
    loadMore,
    selectedId,
    select: setSelectedId,
    sheet,
    isSheetLoading: selectedId !== null && monster.isPending,
    sheetError: monster.isError ? MONSTER_LOAD_ERROR_MESSAGE : null,
    retrySheet: () => void monster.refetch(),
    attribution:
      source === undefined
        ? null
        : {
            text: source.text,
            license: source.license,
            licenseUrl: source.licenseUrl,
            sourceDocument: source.sourceDocument,
            sourceUrl: source.sourceUrl,
          },
  };
}
