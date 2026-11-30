import type {
  Id,
  ParameterCampaignId,
  ParameterSessionFilter,
  ParameterSessionIdFilter,
  Problem,
  RollInput,
  RollResult,
  RollResultPage,
} from '../api/schema';
import { ApiError } from './ApiError';
import type { DiceRepository } from './DiceRepository';
import { createMockRollResult } from './mockDice';

interface MockDiceState {
  rolls: Map<Id, RollResult>;
  nextId: number;
}

function createProblem(
  status: number,
  type: string,
  title: string,
  detail: string,
  instance: string,
  errors?: Problem['errors'],
): Problem {
  return {
    type,
    title,
    status,
    detail,
    instance,
    ...(errors === undefined ? {} : { errors }),
  };
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function createRollId(state: MockDiceState): Id {
  const id = `00000000-0000-4000-8000-${String(state.nextId).padStart(12, '0')}`;
  state.nextId += 1;
  return id;
}

function notFound(rollId: string): ApiError {
  return new ApiError(
    createProblem(
      404,
      '/problems/not-found',
      'Not Found',
      'The requested roll was not found.',
      `/dice/rolls/${rollId}`,
    ),
  );
}

function validatePageParams(
  cursor: string | undefined,
  limit: number | undefined,
): {
  start: number;
  limit: number;
} {
  const start = cursor === undefined ? 0 : Number(cursor);
  const pageLimit = limit ?? 20;
  if (
    !Number.isInteger(start) ||
    start < 0 ||
    !Number.isInteger(pageLimit) ||
    pageLimit < 1 ||
    pageLimit > 100
  ) {
    throw new ApiError(
      createProblem(
        400,
        '/problems/validation-error',
        'Bad Request',
        'The cursor or limit is invalid.',
        '/campaigns/rolls',
      ),
    );
  }
  return { start, limit: pageLimit };
}

export function createMockDiceRepository(): DiceRepository {
  const state: MockDiceState = {
    rolls: new Map(),
    nextId: 1,
  };

  return {
    async roll(input: RollInput): Promise<RollResult> {
      const campaignId = input.campaignId ?? null;
      const visibility = input.visibility ?? (campaignId === null ? 'private' : 'public');
      if (campaignId === null && visibility !== 'private') {
        throw new ApiError(
          createProblem(
            400,
            '/problems/validation-error',
            'Bad Request',
            'Personal rolls must be private.',
            '/dice/roll',
            [{ field: 'visibility', code: 'invalid_value' }],
          ),
        );
      }

      const roll = createMockRollResult(input.expression, {
        advantage: input.advantage,
        id: campaignId === null ? null : createRollId(state),
        visibility,
        character:
          input.characterId === undefined
            ? null
            : { id: input.characterId, name: input.characterId },
        campaignId,
      });
      if (roll.id !== null) {
        state.rolls.set(roll.id, clone(roll));
      }
      return clone(roll);
    },

    async get(rollId: Id): Promise<RollResult> {
      const roll = state.rolls.get(rollId);
      if (roll === undefined) {
        throw notFound(rollId);
      }
      return clone(roll);
    },

    async listCampaignRolls(
      campaignId: ParameterCampaignId,
      params?: {
        characterId?: Id;
        sessionId?: ParameterSessionIdFilter;
        session?: ParameterSessionFilter;
        cursor?: string;
        limit?: number;
      },
    ): Promise<RollResultPage> {
      if (params?.sessionId !== undefined && params.session !== undefined) {
        throw new ApiError(
          createProblem(
            400,
            '/problems/validation-error',
            'Bad Request',
            'The sessionId and session filters cannot be combined.',
            `/campaigns/${campaignId}/rolls`,
            [{ field: 'session', code: 'mutually_exclusive' }],
          ),
        );
      }

      const { start, limit } = validatePageParams(params?.cursor, params?.limit);
      const filtered = [...state.rolls.values()]
        .filter((roll) => roll.campaignId === campaignId)
        .filter(
          (roll) => params?.characterId === undefined || roll.character?.id === params.characterId,
        )
        .filter((roll) => params?.sessionId === undefined || roll.sessionId === params.sessionId)
        .filter(
          (roll) =>
            params?.session !== 'current' ||
            (roll.sessionId !== null && roll.sessionId !== undefined),
        )
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

      const items = filtered.slice(start, start + limit);
      const nextOffset = start + items.length;
      return clone({
        items,
        nextCursor: nextOffset < filtered.length ? String(nextOffset) : null,
      });
    },
  };
}
