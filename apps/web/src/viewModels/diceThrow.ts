import type { ActionResolutionGm, RollResult } from '../models/api/schema';

export type DieShape = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20';

export interface ThrownDie {
  shape: DieShape;
  labels: string[];
  resultIndex: number;
  kept: boolean;
}

export interface DiceThrow {
  dice: ThrownDie[];
  hiddenCount: number;
}

export type ThrownRoll = Pick<RollResult, 'terms'>;

export const MAX_THROWN_DICE = 24;

export const DIE_FACE_COUNTS: Record<DieShape, number> = {
  d4: 4,
  d6: 6,
  d8: 8,
  d10: 10,
  d12: 12,
  d20: 20,
};

const SHAPES_BY_SIZE: DieShape[] = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'];

function tenSidedLabels(step: 1 | 10): string[] {
  return Array.from({ length: 10 }, (_, index) =>
    step === 10 ? String(index * 10).padStart(2, '0') : String(index),
  );
}

export function dieShapeFor(sides: number): DieShape {
  return SHAPES_BY_SIZE.find((shape) => DIE_FACE_COUNTS[shape] >= sides) ?? 'd20';
}

export function thrownDice(sides: number, value: number, kept: boolean): ThrownDie[] {
  if (sides === 100) {
    return [
      {
        shape: 'd10',
        labels: tenSidedLabels(10),
        resultIndex: value === 100 ? 0 : Math.floor(value / 10),
        kept,
      },
      { shape: 'd10', labels: tenSidedLabels(1), resultIndex: value % 10, kept },
    ];
  }
  if (sides === 10) {
    return [{ shape: 'd10', labels: tenSidedLabels(1), resultIndex: value % 10, kept }];
  }
  const shape = dieShapeFor(sides);
  const faceCount = DIE_FACE_COUNTS[shape];
  const labels = Array.from({ length: faceCount }, (_, index) => String((index % sides) + 1));
  const resultIndex = (value - 1) % faceCount;
  labels[resultIndex] = String(value);
  return [{ shape, labels, resultIndex, kept }];
}

export function diceThrowOf(rolls: readonly ThrownRoll[]): DiceThrow {
  const all = rolls.flatMap((roll) =>
    roll.terms.flatMap((term) =>
      term.kind === 'dice'
        ? term.dice.flatMap((die) => thrownDice(term.sides, die.value, die.kept))
        : [],
    ),
  );
  return {
    dice: all.slice(0, MAX_THROWN_DICE),
    hiddenCount: Math.max(0, all.length - MAX_THROWN_DICE),
  };
}

export function resolutionRolls(
  resolution: Pick<ActionResolutionGm, 'sharedRolls' | 'targets'>,
): RollResult[] {
  const checks = resolution.targets.flatMap((target) =>
    target.included && target.check !== null ? [target.check.roll] : [],
  );
  return [...checks, ...resolution.sharedRolls];
}
