import { describe, expect, it } from 'vitest';
import type { DiceTerm, RollResult } from '../models/api/schema';
import {
  MAX_THROWN_DICE,
  diceThrowOf,
  dieShapeFor,
  resolutionRolls,
  thrownDice,
} from '../viewModels/diceThrow';

function diceTerm(sides: number, values: number[], kept: boolean[] = []): DiceTerm {
  return {
    kind: 'dice',
    sign: 'plus',
    count: values.length,
    sides,
    keep: null,
    explode: false,
    reroll: null,
    dice: values.map((value, index) => ({
      value,
      kept: kept[index] ?? true,
      rerolledFrom: null,
      fromExplosion: false,
    })),
    subtotal: values.reduce((sum, value) => sum + value, 0),
  };
}

function roll(terms: RollResult['terms']): Pick<RollResult, 'terms'> {
  return { terms };
}

describe('dice throw', () => {
  it.each([
    [4, 'd4'],
    [6, 'd6'],
    [8, 'd8'],
    [10, 'd10'],
    [12, 'd12'],
    [20, 'd20'],
  ] as const)('throws a d%i as a %s with one label per face', (sides, shape) => {
    const [die] = thrownDice(sides, 3, true);

    expect(die).toMatchObject({ shape, kept: true });
    expect(die?.labels).toHaveLength(sides);
  });

  it('puts the server value on the face that ends up on top', () => {
    const [die] = thrownDice(20, 17, true);

    expect(die?.labels[die.resultIndex]).toBe('17');
  });

  it('numbers a d10 from 0 to 9 and shows 10 as 0', () => {
    const [die] = thrownDice(10, 10, true);

    expect(die?.labels).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
    expect(die?.labels[die.resultIndex]).toBe('0');
  });

  it.each([
    [47, '40', '7'],
    [10, '10', '0'],
    [1, '00', '1'],
    [100, '00', '0'],
  ])('throws a d100 of %i as a tens die on %s and a units die on %s', (value, tens, units) => {
    const [tensDie, unitsDie] = thrownDice(100, value, true);

    expect(tensDie?.labels[tensDie.resultIndex]).toBe(tens);
    expect(unitsDie?.labels[unitsDie.resultIndex]).toBe(units);
  });

  it('throws an unusual die on the nearest shape, with its own numbers', () => {
    const [die] = thrownDice(3, 3, true);

    expect(dieShapeFor(3)).toBe('d4');
    expect(die?.labels).toEqual(['1', '2', '3', '1']);
    expect(die?.labels[die.resultIndex]).toBe('3');
  });

  it('throws a die bigger than a d20 on a d20 that shows the value', () => {
    const [die] = thrownDice(30, 27, true);

    expect(die?.shape).toBe('d20');
    expect(die?.labels[die.resultIndex]).toBe('27');
  });

  it('keeps the dropped dice, marked, and skips the constants', () => {
    const thrown = diceThrowOf([
      roll([
        diceTerm(6, [6, 2, 5, 4], [true, false, true, true]),
        { kind: 'constant', sign: 'plus', value: 1 },
      ]),
    ]);

    expect(thrown.dice.map(({ kept }) => kept)).toEqual([true, false, true, true]);
    expect(thrown.hiddenCount).toBe(0);
  });

  it(`throws at most ${MAX_THROWN_DICE} dice and counts the others`, () => {
    const thrown = diceThrowOf([
      roll([
        diceTerm(
          6,
          Array.from({ length: 30 }, () => 3),
        ),
      ]),
    ]);

    expect(thrown.dice).toHaveLength(MAX_THROWN_DICE);
    expect(thrown.hiddenCount).toBe(30 - MAX_THROWN_DICE);
  });

  it('throws the checks of the included targets, then the shared rolls', () => {
    const attack = { terms: [diceTerm(20, [15])] } as RollResult;
    const ignored = { terms: [diceTerm(20, [2])] } as RollResult;
    const damage = { terms: [diceTerm(8, [5])] } as RollResult;
    const target = {
      combatantId: '00000000-0000-4000-8000-000000000001',
      outcomes: [],
      hitPointsBefore: { current: 10, temporary: 0 },
      hitPointsAfter: { current: 5, temporary: 0 },
      overridden: false,
    };

    expect(
      resolutionRolls({
        sharedRolls: [damage],
        targets: [
          {
            ...target,
            included: true,
            check: { roll: attack },
          },
          {
            ...target,
            included: false,
            check: { roll: ignored },
          },
          { ...target, included: true, check: null },
        ],
      }),
    ).toEqual([attack, damage]);
  });
});
