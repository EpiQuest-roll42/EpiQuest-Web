import { afterEach, describe, expect, it } from 'vitest';
import { createMockRollResult, setMockDiceMode } from '../models/repositories/mockDice';

function dieValues(expression: string, seed?: number): number[] {
  const roll = createMockRollResult(expression, seed === undefined ? {} : { seed });
  return roll.terms.flatMap((term) =>
    term.kind === 'dice' ? term.dice.map(({ value }) => value) : [],
  );
}

describe('mock dice', () => {
  afterEach(() => setMockDiceMode('sequence'));

  it('repeats the same sequence by default, so the tests can check the values', () => {
    expect(dieValues('1d20')).toEqual(dieValues('1d20'));
  });

  it('rolls at random for the demonstration app, inside the bounds of each die', () => {
    setMockDiceMode('random');
    const values = Array.from({ length: 40 }, () => dieValues('1d20')[0] ?? 0);

    expect(values.every((value) => value >= 1 && value <= 20)).toBe(true);
    expect(new Set(values).size).toBeGreaterThan(1);
  });

  it('starts the sequence from the seed, so two seeds give two demonstration rolls', () => {
    expect(dieValues('2d6', 4)).toEqual(dieValues('2d6', 4));
    expect(dieValues('2d6', 4)).not.toEqual(dieValues('2d6', 5));
  });
});
