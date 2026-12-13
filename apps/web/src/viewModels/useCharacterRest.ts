import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useDiceAnimation } from '../app/diceAnimationHooks';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import type { CharacterView, RestInput } from '../models/api/schema';
import { errorCode } from './campaignMembership';
import { characterQueryKey } from './characterQueries';
import { tableKeys } from './tableQueries';

export const REST_ERROR_MESSAGE = "Le repos n'a pas pu être pris. Réessayez.";
export const REST_IN_COMBAT_MESSAGE =
  'Pas de repos pendant un combat : attendez que le MJ y mette fin.';

export interface CharacterRestState {
  shortRest: (hitDice: number) => Promise<boolean>;
  longRest: () => Promise<boolean>;
  isResting: boolean;
  restError: string | null;
  restSummary: string | null;
}

function restSummary(before: CharacterView, after: CharacterView, type: 'short' | 'long'): string {
  if (before.view === 'party' || after.view === 'party') {
    return '';
  }
  const healed = (after.hitPoints?.current ?? 0) - (before.hitPoints?.current ?? 0);
  const prefix = type === 'long' ? 'Repos long terminé' : 'Repos court terminé';
  return `${prefix} : ${healed} PV récupérés, ${after.hitPoints?.current ?? 0} PV sur ${after.hitPoints?.max ?? 0}.`;
}

export function useCharacterRest(character: CharacterView | null): CharacterRestState {
  const { characters } = useRepositories();
  const queryClient = useQueryClient();
  const announce = useRouteAnnouncement();
  const animateDice = useDiceAnimation();
  const [summary, setSummary] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async (input: RestInput) => {
      if (character === null) {
        throw new Error('Aucun personnage.');
      }
      const result = await characters.takeRest(character.id, input);
      return { result, summary: restSummary(character, result.character, input.type) };
    },
    onSuccess: ({ result, summary: text }) => {
      animateDice(result.rolls);
      queryClient.setQueryData(characterQueryKey(result.character.id), result.character);
      const campaignId = result.character.campaign?.id;
      if (campaignId !== undefined) {
        void queryClient.invalidateQueries({ queryKey: tableKeys.journal(campaignId) });
      }
      setSummary(text);
      announce(text);
    },
    onError: (failure) => {
      if (errorCode(failure) === 'character_in_combat') {
        announce(REST_IN_COMBAT_MESSAGE);
      }
    },
  });
  const { mutateAsync } = mutation;
  const run = (input: RestInput) =>
    mutateAsync(input).then(
      () => true,
      () => false,
    );

  return {
    shortRest: (hitDice) => run({ type: 'short', hitDiceToSpend: hitDice }),
    longRest: () => run({ type: 'long' }),
    isResting: mutation.isPending,
    restError: !mutation.isError
      ? null
      : errorCode(mutation.error) === 'character_in_combat'
        ? REST_IN_COMBAT_MESSAGE
        : REST_ERROR_MESSAGE,
    restSummary: summary,
  };
}
