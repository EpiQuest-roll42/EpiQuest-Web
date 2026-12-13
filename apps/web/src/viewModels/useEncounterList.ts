import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import { encounterPath, NEW_ENCOUNTER_SLUG } from './campaignPaths';
import { creatureCountLabel, DIFFICULTY_LABELS } from './encounters';
import { tableKeys } from './tableQueries';

export const ENCOUNTERS_LOAD_ERROR = 'Les rencontres n’ont pas pu être chargées. Réessayez.';

export interface EncounterListItem {
  id: string;
  name: string;
  path: string;
  details: string;
}

export interface EncounterListState {
  items: EncounterListItem[];
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  newPath: string;
}

export function useEncounterList(): EncounterListState {
  const { campaignId = '' } = useParams();
  const { encounters } = useRepositories();
  const query = useQuery({
    queryKey: tableKeys.encounters(campaignId),
    queryFn: () => encounters.list(campaignId),
  });

  return {
    items: (query.data?.items ?? []).map((encounter) => ({
      id: encounter.id,
      name: encounter.name,
      path: encounterPath(campaignId, encounter.id),
      details: [
        creatureCountLabel(encounter),
        `difficulté ${DIFFICULTY_LABELS[encounter.difficulty.rating].toLowerCase()}`,
        encounter.placedAt === null ? null : 'placée sur une carte',
      ]
        .filter((part): part is string => part !== null)
        .join(' · '),
    })),
    isLoading: query.isPending,
    error: query.isError ? ENCOUNTERS_LOAD_ERROR : null,
    retry: () => void query.refetch(),
    newPath: encounterPath(campaignId, NEW_ENCOUNTER_SLUG),
  };
}
