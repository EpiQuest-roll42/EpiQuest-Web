import { DiceRollError, parse, roll } from '@lanterne/rules-engine';
import type {
  Advantage,
  CharacterRef,
  Id,
  RollContext,
  RollResult,
  RollTerm,
  RollVisibility,
  UserPublic,
} from '../api/schema';
import type { ApiError } from './ApiError';
import { mockApiError } from './mockApi';
import { MOCK_USER } from './mockUserState';

const MOCK_ROLLER: UserPublic = {
  id: MOCK_USER.id,
  username: MOCK_USER.username,
};

interface MockRollOptions {
  advantage?: Advantage;
  id?: Id | null;
  visibility?: RollVisibility;
  character?: CharacterRef | null;
  campaignId?: Id | null;
  sessionId?: Id | null;
  context?: RollContext | null;
  seed?: number;
}

export type MockDiceMode = 'sequence' | 'random';

let mockDiceMode: MockDiceMode = 'sequence';

export function setMockDiceMode(mode: MockDiceMode): void {
  mockDiceMode = mode;
}

function randomInt(min: number, max: number): number {
  const range = max - min + 1;
  const limit = Math.floor(0x1_0000_0000 / range) * range;
  const buffer = new Uint32Array(1);
  let value: number;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0] ?? 0;
  } while (value >= limit);
  return min + (value % range);
}

function createRollError(
  detail: string,
  code: string,
  params?: Record<string, number>,
  position?: number,
  length?: number,
): ApiError {
  return mockApiError(400, detail, '/dice/roll', [
    {
      field: 'expression',
      code,
      ...(params === undefined ? {} : { params }),
      ...(position === undefined ? {} : { position }),
      ...(length === undefined ? {} : { length }),
    },
  ]);
}

export function createMockRollResult(
  expression: string,
  options: MockRollOptions = {},
): RollResult {
  const parsed = parse(expression);
  if (!parsed.ok) {
    throw createRollError(
      'The dice expression is invalid.',
      parsed.error.code,
      parsed.error.params,
      parsed.error.position,
      parsed.error.length,
    );
  }

  let sequence = options.seed ?? 0;
  let result;
  try {
    result = roll(
      parsed.value,
      {
        nextInt(min, max) {
          if (mockDiceMode === 'random') {
            return randomInt(min, max);
          }
          const value = min + ((sequence * 7 + 3) % (max - min + 1));
          sequence += 1;
          return value;
        },
      },
      options.advantage ?? 'none',
    );
  } catch (error) {
    if (!(error instanceof DiceRollError)) {
      throw error;
    }
    throw createRollError('The dice expression cannot be rolled.', error.code, error.params);
  }

  const terms: RollTerm[] = result.terms.map((term, index) => {
    const sourceTerm = parsed.value.terms[index]?.term;
    if (term.type === 'constant') {
      return {
        kind: 'constant',
        sign: term.sign === 1 ? 'plus' : 'minus',
        value: term.value,
      };
    }
    if (sourceTerm === undefined || sourceTerm.type !== 'dice') {
      throw new Error('The rules engine returned an unexpected dice term.');
    }

    const keep = sourceTerm.modifiers.find(
      (modifier): modifier is Extract<typeof modifier, { type: 'keep' }> =>
        modifier.type === 'keep',
    );
    const reroll = sourceTerm.modifiers.find(
      (modifier): modifier is Extract<typeof modifier, { type: 'reroll' }> =>
        modifier.type === 'reroll',
    );

    return {
      kind: 'dice',
      sign: term.sign === 1 ? 'plus' : 'minus',
      count: term.count,
      sides: term.sides,
      keep: keep === undefined ? null : { mode: keep.mode, count: keep.count },
      explode: sourceTerm.modifiers.some((modifier) => modifier.type === 'explode'),
      reroll: reroll === undefined ? null : { mode: reroll.mode, value: reroll.value },
      dice: term.dice.map((die) => ({
        value: die.value,
        kept: die.kept,
        rerolledFrom: die.rerolledFrom ?? null,
        fromExplosion: die.fromExplosion,
      })),
      subtotal: Math.abs(term.subtotal),
    };
  });

  return {
    id: options.id ?? null,
    expression: result.expression,
    advantage: options.advantage ?? 'none',
    terms,
    total: result.total,
    capped: result.capped,
    visibility: options.visibility ?? 'public',
    roller: MOCK_ROLLER,
    character: options.character ?? null,
    campaignId: options.campaignId ?? null,
    sessionId: options.sessionId ?? null,
    context: options.context ?? null,
    createdAt: new Date().toISOString(),
  };
}
