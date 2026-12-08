import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import type { RollResult } from '../models/api/schema';
import { PLAYER_DISPLAY_ROLL_LIMIT } from '../models/repositories/PlayerRollRepository';

const LOAD_ERROR_MESSAGE = 'Impossible de charger les jets publics. Veuillez réessayer.';

export type PlayerRollViewState = Pick<RollResult, 'id' | 'expression' | 'total' | 'createdAt'> & {
  rollerName: string;
  characterName: string | null;
};

export interface PlayerRollsScreenState {
  rolls: PlayerRollViewState[] | null;
  hasCampaignId: boolean;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

export function usePlayerRolls(displayToken: string): PlayerRollsScreenState {
  const { campaignId } = useParams();
  const { playerRolls } = useRepositories();
  const enabled = campaignId !== undefined && displayToken !== '';
  const query = useQuery({
    queryKey: ['player-display-rolls', campaignId],
    queryFn: async () => {
      if (campaignId === undefined || displayToken === '') {
        throw new Error("La campagne et le jeton d'affichage sont requis.");
      }

      const rolls = await playerRolls.listLatestPublicRolls(campaignId, displayToken);
      return rolls
        .filter((roll) => roll.visibility === 'public')
        .slice(0, PLAYER_DISPLAY_ROLL_LIMIT)
        .map((roll) => ({
          id: roll.id,
          expression: roll.expression,
          total: roll.total,
          createdAt: roll.createdAt,
          rollerName: roll.roller.username,
          characterName: roll.character?.name ?? null,
        }));
    },
    enabled,
    staleTime: 0,
  });

  return {
    rolls: query.data ?? null,
    hasCampaignId: campaignId !== undefined,
    isLoading: enabled && query.isFetching,
    error: query.isError ? LOAD_ERROR_MESSAGE : null,
    retry: () => {
      void query.refetch();
    },
  };
}
