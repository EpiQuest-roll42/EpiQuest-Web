import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useDiceAnimation } from '../app/diceAnimationHooks';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import type { RollVisibility } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { rollTitle } from './journal';
import { rollAnnouncement, toRollResultView, type RollResultView } from './rollResult';
import { tableKeys } from './tableQueries';

export const DICE_EXPRESSION_REQUIRED = 'Saisissez une expression, par exemple 1d20+5.';
export const DICE_EXPRESSION_INVALID =
  'Expression invalide : écrivez par exemple 1d20+5, 2d6 ou 4d6kh3.';
export const DICE_ROLL_FAILED = 'Le jet a échoué. Réessayez.';
export const QUICK_DICE = [4, 6, 8, 10, 12, 20, 100] as const;

export function addDieToExpression(expression: string, sides: number): string {
  const terms = expression
    .split('+')
    .map((term) => term.trim())
    .filter((term) => term !== '');
  const index = terms.findIndex((term) => new RegExp(`^\\d*d${sides}$`, 'i').test(term));
  if (index === -1) {
    return [...terms, `1d${sides}`].join('+');
  }
  const count = Number.parseInt(terms[index] ?? '', 10);
  terms[index] = `${(Number.isNaN(count) ? 1 : count) + 1}d${sides}`;
  return terms.join('+');
}

const VISIBILITY_OPTIONS: readonly { value: RollVisibility; label: string }[] = [
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Privé' },
  { value: 'hidden', label: 'Caché' },
];

export interface TableDiceState {
  expression: string;
  setExpression: (expression: string) => void;
  visibility: RollVisibility;
  setVisibility: (visibility: RollVisibility) => void;
  visibilityOptions: readonly { value: RollVisibility; label: string }[];
  error: string | null;
  isRolling: boolean;
  lastRoll: RollResultView | null;
  roll: () => void;
  addDie: (sides: number) => void;
  clearExpression: () => void;
}

export function useTableDice(
  campaignId: string,
  options: { isGameMaster: boolean; characterId?: string | null },
): TableDiceState {
  const { dice } = useRepositories();
  const queryClient = useQueryClient();
  const announce = useRouteAnnouncement();
  const animateDice = useDiceAnimation();
  const [expression, setExpressionState] = useState('1d20');
  const [visibility, setVisibility] = useState<RollVisibility>('public');
  const [checkError, setCheckError] = useState<string | null>(null);
  const [lastRoll, setLastRoll] = useState<RollResultView | null>(null);
  const [isComposing, setIsComposing] = useState(false);

  const mutation = useMutation({
    mutationFn: (rolled: string) =>
      dice.roll({
        expression: rolled,
        campaignId,
        visibility: options.isGameMaster || visibility !== 'hidden' ? visibility : 'public',
        ...(options.characterId ? { characterId: options.characterId } : {}),
      }),
    onSuccess: (result) => {
      const view = toRollResultView(result, rollTitle(result));
      setLastRoll(view);
      announce(rollAnnouncement(view));
      animateDice([result]);
      void queryClient.invalidateQueries({ queryKey: tableKeys.journal(campaignId) });
    },
  });

  function send(rolled: string) {
    if (mutation.isPending) {
      return;
    }
    if (rolled.trim() === '') {
      setCheckError(DICE_EXPRESSION_REQUIRED);
      return;
    }
    setCheckError(null);
    setIsComposing(false);
    mutation.mutate(rolled.trim());
  }

  const apiError = mutation.error;
  return {
    expression,
    setExpression: (value) => {
      setExpressionState(value);
      setIsComposing(false);
      setCheckError(null);
    },
    visibility,
    setVisibility,
    visibilityOptions: options.isGameMaster
      ? VISIBILITY_OPTIONS
      : VISIBILITY_OPTIONS.filter(({ value }) => value !== 'hidden'),
    error:
      checkError ??
      (apiError === null
        ? null
        : apiError instanceof ApiError && apiError.problem.status === 400
          ? DICE_EXPRESSION_INVALID
          : DICE_ROLL_FAILED),
    isRolling: mutation.isPending,
    lastRoll,
    roll: () => send(expression),
    addDie: (sides) => {
      const composed = isComposing ? addDieToExpression(expression, sides) : `1d${sides}`;
      setExpressionState(composed);
      setIsComposing(true);
      setCheckError(null);
      announce(`Expression : ${composed}`);
    },
    clearExpression: () => {
      setExpressionState('');
      setIsComposing(true);
      setCheckError(null);
    },
  };
}
