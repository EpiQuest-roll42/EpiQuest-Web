import { useCallback, useState } from 'react';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useParams } from 'react-router';
import { useDiceAnimation } from '../app/diceAnimationHooks';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement, useRouteStatus } from '../app/routeStatusHooks';
import { ApiError } from '../models/repositories/ApiError';
import type {
  AbilityCode,
  CharacterActionResult,
  HitPointsAdjustmentKind,
  RollVisibility,
} from '../models/api/schema';
import { characterCreationPath, characterLevelUpPath } from './campaignPaths';
import { characterQueryKey } from './characterQueries';
import {
  CHARACTER_MAX_LEVEL,
  toCharacterSheetScreen,
  type CharacterSheetScreen,
} from './characterSheet';
import { noticeFrom } from './navigationNotice';
import { useCharacterRest } from './useCharacterRest';
import { rollAnnouncement, toRollResultView, type RollResultView } from './rollResult';
import { ABILITY_LABELS } from './srdLabels';

export const SHEET_LOAD_ERROR_MESSAGE = 'Impossible de charger cette fiche. Réessayez.';
export const SHEET_NOT_FOUND_MESSAGE = "Cette fiche n'existe pas ou ne vous est pas accessible.";
export const ROLL_ERROR_MESSAGE = 'Le jet a échoué. Réessayez.';
export const HIT_POINTS_ERROR_MESSAGE = "Les PV n'ont pas pu être corrigés. Vérifiez la valeur.";

export { characterQueryKey };
export { REST_ERROR_MESSAGE } from './useCharacterRest';

export type CheckRequest =
  { type: 'skill'; key: string; label: string } | { type: 'ability' | 'save'; key: AbilityCode };

export interface VisibilityOption {
  value: RollVisibility;
  label: string;
}

export interface CharacterSheetScreenState {
  sheet: CharacterSheetScreen | null;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  creationPath: string | null;
  levelUpPath: string | null;
  canRoll: boolean;
  visibilityOptions: VisibilityOption[];
  rollVisibility: RollVisibility;
  setRollVisibility: (visibility: RollVisibility) => void;
  roll: (check: CheckRequest) => void;
  rollingKey: string | null;
  lastRoll: RollResultView | null;
  rollError: string | null;
  canRest: boolean;
  shortRest: (hitDice: number) => Promise<boolean>;
  longRest: () => Promise<boolean>;
  isResting: boolean;
  restError: string | null;
  restSummary: string | null;
  adjustHitPoints: (kind: HitPointsAdjustmentKind, amount: number) => Promise<boolean>;
  isAdjusting: boolean;
  adjustError: string | null;
}

const PLAYER_VISIBILITIES: VisibilityOption[] = [
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Privé' },
];

const GAME_MASTER_VISIBILITIES: VisibilityOption[] = [
  ...PLAYER_VISIBILITIES,
  { value: 'hidden', label: 'Caché (MJ)' },
];

function checkTitle(check: CheckRequest): string {
  switch (check.type) {
    case 'skill':
      return check.label;
    case 'save':
      return `Sauvegarde de ${ABILITY_LABELS[check.key]}`;
    case 'ability':
      return `Test de ${ABILITY_LABELS[check.key]}`;
  }
}

function checkKey(check: CheckRequest): string {
  return `${check.type}-${check.key}`;
}

function isNotFound(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)
  );
}

export function useCharacterSheet(): CharacterSheetScreenState {
  const { characterId } = useParams();
  const { characters } = useRepositories();
  const queryClient = useQueryClient();
  const announce = useRouteAnnouncement();
  const animateDice = useDiceAnimation();
  const location = useLocation();
  useRouteStatus(noticeFrom(location.state));
  const [rollVisibility, setRollVisibility] = useState<RollVisibility>('public');
  const [lastRoll, setLastRoll] = useState<RollResultView | null>(null);

  const query = useQuery({
    queryKey: characterQueryKey(characterId ?? ''),
    queryFn: characterId === undefined ? skipToken : () => characters.get(characterId),
  });
  const character = query.data ?? null;
  const sheet = character === null ? null : toCharacterSheetScreen(character);
  const isActive = sheet !== null && sheet.viewer !== 'party' && !sheet.isDraft;

  const rollMutation = useMutation({
    mutationFn: async (check: CheckRequest) => {
      if (characterId === undefined) {
        throw new Error('Aucun personnage.');
      }
      const result = await characters.rollCheck(characterId, {
        type: check.type,
        key: check.key,
        visibility: rollVisibility,
      });
      return { result, view: toRollResultView(result, checkTitle(check)) };
    },
    onSuccess: ({ result, view }) => {
      animateDice([result]);
      setLastRoll(view);
      announce(rollAnnouncement(view));
    },
  });

  const applyResult = useCallback(
    (result: CharacterActionResult) => {
      animateDice(result.rolls);
      if (characterId !== undefined) {
        queryClient.setQueryData(characterQueryKey(characterId), result.character);
      }
    },
    [animateDice, characterId, queryClient],
  );

  const rest = useCharacterRest(character);

  const hitPointsMutation = useMutation({
    mutationFn: async (input: { kind: HitPointsAdjustmentKind; amount: number }) => {
      if (characterId === undefined) {
        throw new Error('Aucun personnage.');
      }
      return characters.adjustHitPoints(characterId, { method: 'amount', ...input });
    },
    onSuccess: (result) => {
      applyResult(result);
      const hitPoints = result.character.hitPoints;
      if (hitPoints !== null) {
        announce(`PV corrigés : ${hitPoints.current} PV sur ${hitPoints.max}.`);
      }
    },
  });

  const { mutate: mutateRoll } = rollMutation;
  const roll = useCallback(
    (check: CheckRequest) => {
      if (!rollMutation.isPending) {
        mutateRoll(check);
      }
    },
    [mutateRoll, rollMutation.isPending],
  );

  const { mutateAsync: adjust } = hitPointsMutation;

  return {
    sheet,
    isLoading: query.isPending && characterId !== undefined,
    error:
      characterId === undefined || (query.isError && isNotFound(query.error))
        ? SHEET_NOT_FOUND_MESSAGE
        : query.isError
          ? SHEET_LOAD_ERROR_MESSAGE
          : null,
    retry: () => void query.refetch(),
    creationPath:
      sheet !== null && sheet.viewer === 'owner' && sheet.isDraft
        ? characterCreationPath(sheet.id)
        : null,
    levelUpPath:
      character?.view === 'owner' &&
      character.status === 'active' &&
      character.level < CHARACTER_MAX_LEVEL
        ? characterLevelUpPath(character.id)
        : null,
    canRoll: isActive,
    visibilityOptions: sheet?.viewer === 'gm' ? GAME_MASTER_VISIBILITIES : PLAYER_VISIBILITIES,
    rollVisibility,
    setRollVisibility,
    roll,
    rollingKey:
      rollMutation.isPending && rollMutation.variables ? checkKey(rollMutation.variables) : null,
    lastRoll,
    rollError: rollMutation.isError ? ROLL_ERROR_MESSAGE : null,
    canRest: isActive,
    ...rest,
    adjustHitPoints: (kind, amount) =>
      adjust({ kind, amount }).then(
        () => true,
        () => false,
      ),
    isAdjusting: hitPointsMutation.isPending,
    adjustError: hitPointsMutation.isError ? HIT_POINTS_ERROR_MESSAGE : null,
  };
}
