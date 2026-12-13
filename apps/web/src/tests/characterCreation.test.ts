import { describe, expect, it } from 'vitest';
import type { AbilityOptions, ChoiceGroup } from '../models/api/schema';
import {
  assignValue,
  canChangePointBuy,
  defaultValues,
  firstIncompleteSlug,
  isStepSlug,
  isValidAssignment,
  neighbourSteps,
  optionLabel,
  pointBuySpent,
  remainingText,
  slugForStep,
  toWarningViews,
  toggleOption,
  type AbilityValues,
} from '../viewModels/characterCreation';

const OPTIONS: AbilityOptions = {
  methods: ['pointBuy', 'standardArray', 'roll'],
  pointBuyBudget: 27,
  pointBuyCosts: [
    { score: 8, cost: 0 },
    { score: 9, cost: 1 },
    { score: 10, cost: 2 },
    { score: 11, cost: 3 },
    { score: 12, cost: 4 },
    { score: 13, cost: 5 },
    { score: 14, cost: 7 },
    { score: 15, cost: 9 },
  ],
  standardArray: [15, 14, 13, 12, 10, 8],
  rolledValues: null,
};

const ALL_EIGHT: AbilityValues = { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 };

function group(overrides: Partial<ChoiceGroup> = {}): ChoiceGroup {
  return {
    id: 'skills',
    choose: 2,
    chosen: [],
    options: ['a', 'b', 'c'].map((id) => ({
      id,
      grants: [{ kind: 'ref', ref: { id, name: id.toUpperCase() }, quantity: 1 }],
    })),
    ...overrides,
  };
}

describe('creation steps', () => {
  it('recognises the step slugs of the URL and maps the server steps to them', () => {
    expect(isStepSlug('caracteristiques')).toBe(true);
    expect(isStepSlug('abilities')).toBe(false);
    expect(isStepSlug(undefined)).toBe(false);
    expect(slugForStep('proficiencies')).toBe('competences');
  });

  it('resumes at the first step that is not complete, or at the summary', () => {
    expect(firstIncompleteSlug([])).toBe('espece');
    expect(firstIncompleteSlug(['species', 'class'])).toBe('historique');
    expect(
      firstIncompleteSlug([
        'species',
        'class',
        'background',
        'abilities',
        'proficiencies',
        'equipment',
        'spells',
      ]),
    ).toBe('resume');
  });

  it('gives the previous and next steps, and none at the ends', () => {
    expect(neighbourSteps('espece')).toMatchObject({ previous: null, next: { slug: 'classe' } });
    expect(neighbourSteps('caracteristiques')).toMatchObject({
      previous: { slug: 'historique' },
      next: { slug: 'competences' },
    });
    expect(neighbourSteps('resume')).toMatchObject({ previous: { slug: 'sorts' }, next: null });
  });
});

describe('point buy (SRD 5.1: 27 points, scores from 8 to 15)', () => {
  it('counts the points spent with the cost table of the server', () => {
    expect(pointBuySpent(OPTIONS, ALL_EIGHT)).toBe(0);
    expect(pointBuySpent(OPTIONS, { str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 })).toBe(27);
    expect(pointBuySpent(OPTIONS, { ...ALL_EIGHT, str: 16 })).toBeNull();
  });

  it('refuses to go above 15, below 8, or over the budget', () => {
    const full: AbilityValues = { str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 };

    expect(canChangePointBuy(OPTIONS, ALL_EIGHT, 'str', 1)).toBe(true);
    expect(canChangePointBuy(OPTIONS, ALL_EIGHT, 'str', -1)).toBe(false);
    expect(canChangePointBuy(OPTIONS, { ...ALL_EIGHT, str: 15 }, 'str', 1)).toBe(false);
    expect(canChangePointBuy(OPTIONS, full, 'int', 1)).toBe(false);
    expect(canChangePointBuy(OPTIONS, full, 'str', -1)).toBe(true);
  });

  it('accepts any spread within the budget', () => {
    expect(isValidAssignment('pointBuy', OPTIONS, ALL_EIGHT)).toBe(true);
    expect(
      isValidAssignment('pointBuy', OPTIONS, { str: 15, dex: 15, con: 15, int: 9, wis: 8, cha: 8 }),
    ).toBe(false);
  });
});

describe('standard array and rolled values', () => {
  it('starts with the values sorted from the highest, in the order of the abilities', () => {
    expect(defaultValues('pointBuy', OPTIONS)).toEqual(ALL_EIGHT);
    expect(defaultValues('standardArray', OPTIONS)).toEqual({
      str: 15,
      dex: 14,
      con: 13,
      int: 12,
      wis: 10,
      cha: 8,
    });
    expect(defaultValues('roll', OPTIONS)).toBeNull();
    expect(defaultValues('roll', { ...OPTIONS, rolledValues: [9, 17, 12, 11, 14, 8] })).toEqual({
      str: 17,
      dex: 14,
      con: 12,
      int: 11,
      wis: 9,
      cha: 8,
    });
  });

  it('swaps a value with the ability that held it, so the array stays complete', () => {
    const values = defaultValues('standardArray', OPTIONS)!;
    const swapped = assignValue(values, 'dex', 15);

    expect(swapped).toMatchObject({ str: 14, dex: 15 });
    expect(isValidAssignment('standardArray', OPTIONS, swapped)).toBe(true);
  });

  it('only accepts a permutation of the standard array or of the rolled values', () => {
    const values = defaultValues('standardArray', OPTIONS)!;

    expect(isValidAssignment('standardArray', OPTIONS, { ...values, cha: 15 })).toBe(false);
    expect(isValidAssignment('roll', OPTIONS, values)).toBe(false);
    expect(
      isValidAssignment('roll', { ...OPTIONS, rolledValues: [15, 14, 13, 12, 10, 8] }, values),
    ).toBe(true);
  });
});

describe('choice groups', () => {
  it('names an option with its grants', () => {
    expect(
      optionLabel({
        id: 'pack',
        grants: [
          { kind: 'ref', ref: { id: 'arrow', name: 'Flèche' }, quantity: 20 },
          { kind: 'abilityBonus', ability: 'dex', value: 1 },
        ],
      }),
    ).toBe('Flèche ×20, Dextérité +1');
  });

  it('says how many choices are left', () => {
    expect(remainingText(group())).toBe('2 choix restants sur 2.');
    expect(remainingText(group({ chosen: ['a'] }))).toBe('1 choix restant sur 2.');
    expect(remainingText(group({ chosen: ['a', 'b'] }))).toBe('2 choix faits.');
    expect(remainingText(group({ choose: 1, chosen: ['a'] }))).toBe('Choix fait.');
  });

  it('replaces a single choice, and toggles multiple choices up to the limit', () => {
    expect(toggleOption(group({ choose: 1, chosen: ['a'] }), 'b')).toEqual(['b']);
    expect(toggleOption(group({ chosen: ['a'] }), 'b')).toEqual(['a', 'b']);
    expect(toggleOption(group({ chosen: ['a', 'b'] }), 'a')).toEqual(['b']);
    expect(toggleOption(group({ chosen: ['a', 'b'] }), 'c')).toEqual(['a', 'b']);
  });
});

describe('toWarningViews', () => {
  it('translates each warning once and links it to its step', () => {
    expect(
      toWarningViews([
        { code: 'spells_not_chosen', groupId: 'mock-weaver-cantrips' },
        { code: 'spells_not_chosen', groupId: 'mock-weaver-spells' },
        { code: 'unknown_code' },
      ]),
    ).toEqual([
      {
        key: 'spells_not_chosen',
        text: 'Des sorts restent à choisir.',
        slug: 'sorts',
        stepTitle: 'Sorts',
      },
      {
        key: 'unknown_code',
        text: 'Point à vérifier (unknown_code).',
        slug: 'resume',
        stepTitle: 'Résumé',
      },
    ]);
  });
});
