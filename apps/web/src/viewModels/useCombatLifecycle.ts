import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRepositories } from '../app/repositoriesContext';
import type { CombatGm, MapGmView } from '../models/api/schema';
import { errorCode } from './campaignMembership';
import { gmActionSentence } from './journal';
import { tableKeys } from './tableQueries';

export const COMBATANTS_REQUIRED = 'Choisissez au moins un combattant.';
export const COMBAT_NO_MAP = 'Aucune carte active : choisissez-en une dans la préparation.';
export const COMBAT_ALREADY_ACTIVE = 'Un combat est déjà en cours dans cette campagne.';
export const COMBAT_START_FAILED = 'Le combat n’a pas pu être lancé. Réessayez.';
export const COMBAT_PENDING_ACTIONS =
  'Validez ou annulez d’abord les actions en attente, puis terminez le combat.';
export const COMBAT_END_FAILED = 'Le combat n’a pas pu être terminé. Réessayez.';
export const UNDO_ORDER_MESSAGE =
  'Défaites d’abord les actions plus récentes qui touchent les mêmes cibles.';
export const UNDO_FAILED_MESSAGE = 'L’action n’a pas pu être défaite. Réessayez.';

export interface CombatCandidate {
  tokenId: string;
  name: string;
  kindLabel: string;
  hidden: boolean;
}

export interface CombatLifecycleState {
  combatCandidates: CombatCandidate[];
  startCombat: (tokenIds: readonly string[]) => Promise<string | null>;
  endCombat: () => void;
  isEndingCombat: boolean;
  combatError: string | null;
  undoAction: (actionId: string) => void;
  busyUndoId: string | null;
  undoError: string | null;
}

interface CombatLifecycleOptions {
  campaignId: string;
  combatId: string | null;
  map: MapGmView | null;
  characterName: (characterId: string) => string;
  combatantName: (combatantId: string) => string;
  refreshTable: () => void;
  announce: (message: string) => void;
}

export function useCombatLifecycle({
  campaignId,
  combatId,
  map,
  characterName,
  combatantName,
  refreshTable,
  announce,
}: CombatLifecycleOptions): CombatLifecycleState {
  const { combats } = useRepositories();
  const queryClient = useQueryClient();

  const candidates: CombatCandidate[] = (map?.tokens ?? [])
    .filter(({ layer }) => layer === 'tokens')
    .map((token) =>
      token.kind === 'creature'
        ? {
            tokenId: token.id,
            name: token.displayName,
            kindLabel: 'Créature',
            hidden: token.hidden,
          }
        : {
            tokenId: token.id,
            name: characterName(token.characterId),
            kindLabel: 'Personnage',
            hidden: false,
          },
    );

  const storeCombat = (combat: CombatGm) => {
    queryClient.setQueryData(tableKeys.combat(campaignId, combat.id), combat);
    refreshTable();
  };

  const startMutation = useMutation({
    mutationFn: ({ mapId, tokenIds }: { mapId: string; tokenIds: string[] }) =>
      combats.startCombat(mapId, { tokenIds }),
    onSuccess: (combat) => {
      storeCombat(combat);
      const first = combat.combatants.find(({ id }) => id === combat.currentTurn);
      const firstName = candidates.find(({ tokenId }) => tokenId === first?.tokenId)?.name;
      announce(
        firstName === undefined
          ? 'Combat lancé : round 1.'
          : `Combat lancé : round 1, au tour de ${firstName}.`,
      );
    },
  });

  const endMutation = useMutation({
    mutationFn: (id: string) => combats.endCombat(id),
    onSuccess: (combat) => {
      storeCombat(combat);
      announce('Combat terminé. Les effets restent sur leurs cibles.');
    },
  });

  const undoMutation = useMutation({
    mutationFn: ({ id, actionId }: { id: string; actionId: string }) =>
      combats.undoAction(id, actionId),
    onSuccess: (action) => {
      refreshTable();
      announce(`Action défaite : ${gmActionSentence(action, combatantName)}.`);
    },
  });

  const endError = endMutation.isError
    ? errorCode(endMutation.error) === 'pending_actions'
      ? COMBAT_PENDING_ACTIONS
      : COMBAT_END_FAILED
    : null;
  const undoError = undoMutation.isError
    ? errorCode(undoMutation.error) === 'undo_order'
      ? UNDO_ORDER_MESSAGE
      : UNDO_FAILED_MESSAGE
    : null;

  return {
    combatCandidates: candidates,
    startCombat: async (tokenIds) => {
      if (tokenIds.length === 0) {
        return COMBATANTS_REQUIRED;
      }
      if (map === null) {
        return COMBAT_NO_MAP;
      }
      try {
        await startMutation.mutateAsync({ mapId: map.id, tokenIds: [...tokenIds] });
        endMutation.reset();
        return null;
      } catch (error) {
        return errorCode(error) === 'combat_already_active'
          ? COMBAT_ALREADY_ACTIVE
          : COMBAT_START_FAILED;
      }
    },
    endCombat: () => {
      if (combatId !== null && !endMutation.isPending) {
        endMutation.mutate(combatId);
      }
    },
    isEndingCombat: endMutation.isPending,
    combatError: endError,
    undoAction: (actionId) => {
      if (combatId !== null && !undoMutation.isPending) {
        undoMutation.mutate({ id: combatId, actionId });
      }
    },
    busyUndoId: undoMutation.isPending ? (undoMutation.variables?.actionId ?? null) : null,
    undoError,
  };
}
