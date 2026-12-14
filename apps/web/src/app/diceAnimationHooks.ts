import { useCallback, useContext } from 'react';
import { diceThrowOf } from '../viewModels/diceThrow';
import type { ThrownRoll } from '../viewModels/diceThrow';
import { DiceAnimationContext } from './diceAnimationContext';
import type { DiceThrowRequest } from './diceAnimationContext';

export function useDiceAnimation(): (rolls: readonly ThrownRoll[]) => void {
  const context = useContext(DiceAnimationContext);
  const throwDice = context?.throwDice;
  return useCallback(
    (rolls: readonly ThrownRoll[]) => {
      throwDice?.(diceThrowOf(rolls));
    },
    [throwDice],
  );
}

export function useDiceThrowRequest(): {
  request: DiceThrowRequest | null;
  finish(id: number): void;
} {
  const context = useContext(DiceAnimationContext);
  if (context === null) {
    throw new Error("L'animation des dés doit être fournie par DiceAnimationProvider.");
  }
  return { request: context.request, finish: context.finish };
}

export function useDiceAnimationPreference(): {
  enabled: boolean;
  setEnabled(enabled: boolean): void;
} {
  const context = useContext(DiceAnimationContext);
  if (context === null) {
    throw new Error("L'animation des dés doit être fournie par DiceAnimationProvider.");
  }
  return { enabled: context.enabled, setEnabled: context.setEnabled };
}
