import { useEffect, useRef } from 'react';
import { useDiceAnimation } from '../app/diceAnimationHooks';
import { useRepositories } from '../app/repositoriesContext';
import type { RollResult } from '../models/api/schema';
import { PLAYER_DISPLAY_ROLL_LIMIT } from '../models/repositories/PlayerRollRepository';
import { usePlayerDisplayQuery, type PlayerDisplayQueryState } from './usePlayerDisplayQuery';

const LOAD_ERROR_MESSAGE = 'Impossible de charger les jets publics. Veuillez réessayer.';

export type PlayerRollViewState = Pick<
  RollResult,
  'id' | 'expression' | 'terms' | 'total' | 'createdAt'
> & {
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
          terms: roll.terms,
          total: roll.total,
          createdAt: roll.createdAt,
          rollerName: roll.roller.username,
          characterName: roll.character?.name ?? null,
        })),
    LOAD_ERROR_MESSAGE,
  );
  const animateDice = useDiceAnimation();
  const seenRollIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (data === null) {
      return;
    }
    const seen = seenRollIds.current;
    const fresh = data.filter((roll) => roll.id !== null && seen !== null && !seen.has(roll.id));
    if (fresh.length > 0) {
      animateDice(fresh);
    }
    seenRollIds.current = new Set(data.flatMap((roll) => (roll.id === null ? [] : [roll.id])));
  }, [animateDice, data]);

  return { rolls: data, ...state };
}
