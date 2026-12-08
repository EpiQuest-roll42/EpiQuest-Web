import { useRepositories } from '../app/repositoriesContext';
import type { RollResult } from '../models/api/schema';
import { PLAYER_DISPLAY_ROLL_LIMIT } from '../models/repositories/PlayerRollRepository';
import { usePlayerDisplayQuery, type PlayerDisplayQueryState } from './usePlayerDisplayQuery';

const LOAD_ERROR_MESSAGE = 'Impossible de charger les jets publics. Veuillez réessayer.';

export type PlayerRollViewState = Pick<RollResult, 'id' | 'expression' | 'total' | 'createdAt'> & {
  rollerName: string;
  characterName: string | null;
};

export interface PlayerRollsScreenState extends Omit<
  PlayerDisplayQueryState<PlayerRollViewState[]>,
  'data'
> {
  rolls: PlayerRollViewState[] | null;
}

export function usePlayerRolls(displayToken: string): PlayerRollsScreenState {
  const { playerRolls } = useRepositories();
  const { data, ...state } = usePlayerDisplayQuery(
    'player-display-rolls',
    displayToken,
    async (campaignId, token) =>
      (await playerRolls.listLatestPublicRolls(campaignId, token))
        .filter((roll) => roll.visibility === 'public')
        .slice(0, PLAYER_DISPLAY_ROLL_LIMIT)
        .map((roll) => ({
          id: roll.id,
          expression: roll.expression,
          total: roll.total,
          createdAt: roll.createdAt,
          rollerName: roll.roller.username,
          characterName: roll.character?.name ?? null,
        })),
    LOAD_ERROR_MESSAGE,
  );
  return { rolls: data, ...state };
}
