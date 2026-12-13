import { createContext } from 'react';
import type { DiceThrow } from '../viewModels/diceThrow';

export interface DiceThrowRequest extends DiceThrow {
  id: number;
}

export interface DiceAnimationContextValue {
  request: DiceThrowRequest | null;
  enabled: boolean;
  throwDice(diceThrow: DiceThrow): void;
  finish(id: number): void;
  setEnabled(enabled: boolean): void;
}

export const DiceAnimationContext = createContext<DiceAnimationContextValue | null>(null);
