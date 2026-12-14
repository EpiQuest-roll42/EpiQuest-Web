import type { Problem } from '../api/schema';
import { ApiError } from './ApiError';

const PROBLEM_KINDS = {
  400: { type: '/problems/validation-error', title: 'Bad Request' },
  401: { type: '/problems/unauthorized', title: 'Unauthorized' },
  403: { type: '/problems/forbidden', title: 'Forbidden' },
  404: { type: '/problems/not-found', title: 'Not Found' },
  409: { type: '/problems/conflict', title: 'Conflict' },
  412: { type: '/problems/precondition-failed', title: 'Precondition Failed' },
  413: { type: '/problems/payload-too-large', title: 'Payload Too Large' },
  415: { type: '/problems/unsupported-media-type', title: 'Unsupported Media Type' },
  428: { type: '/problems/precondition-required', title: 'Precondition Required' },
  429: { type: '/problems/too-many-requests', title: 'Too Many Requests' },
} as const satisfies Record<number, Pick<Problem, 'type' | 'title'>>;

export type MockProblemStatus = keyof typeof PROBLEM_KINDS;

export function mockApiError(
  status: MockProblemStatus,
  detail: string,
  instance: string,
  errors?: Problem['errors'],
): ApiError {
  return new ApiError({
    ...PROBLEM_KINDS[status],
    status,
    detail,
    instance,
    ...(errors === undefined ? {} : { errors }),
  });
}

export function clone<T>(value: T): T {
  return structuredClone(value);
}

export interface MockPageParams {
  cursor?: string;
  limit?: number;
}

const DEFAULT_PAGE_LIMIT = 20;
const MAX_PAGE_LIMIT = 100;

export function paginate<T>(
  values: readonly T[],
  params: MockPageParams | undefined,
  instance: string,
): { items: T[]; nextCursor: string | null } {
  const start = params?.cursor === undefined ? 0 : Number(params.cursor);
  const limit = params?.limit ?? DEFAULT_PAGE_LIMIT;
  if (
    !Number.isInteger(start) ||
    start < 0 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > MAX_PAGE_LIMIT
  ) {
    throw mockApiError(400, 'The cursor or limit is invalid.', instance);
  }
  const items = values.slice(start, start + limit);
  const nextOffset = start + items.length;
  return {
    items: clone(items),
    nextCursor: nextOffset < values.length ? String(nextOffset) : null,
  };
}
