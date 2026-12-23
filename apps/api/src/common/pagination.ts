import { validationProblem } from './problem.js';

export interface PageRequest {
  readonly offset: number;
  readonly limit: number;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

const MAX_OFFSET = 1_000_000;

export function readPageRequest(query: { cursor?: string; limit?: number }): PageRequest {
  const limit = query.limit ?? 20;
  if (query.cursor === undefined) {
    return { offset: 0, limit };
  }
  const offset = decodeOffset(query.cursor);
  if (offset === null) {
    throw validationProblem([{ field: 'cursor', code: 'invalid_value' }]);
  }
  return { offset, limit };
}

export function toPage<T>(rows: readonly T[], request: PageRequest): Page<T> {
  const items = rows.slice(0, request.limit);
  const hasMore = rows.length > request.limit;
  return { items, nextCursor: hasMore ? encodeOffset(request.offset + request.limit) : null };
}

function encodeOffset(offset: number): string {
  return Buffer.from(JSON.stringify({ o: offset })).toString('base64url');
}

function decodeOffset(cursor: string): number | null {
  try {
    const value: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    const offset = (value as { o?: unknown } | null)?.o;
    return Number.isInteger(offset) && (offset as number) >= 0 && (offset as number) <= MAX_OFFSET
      ? (offset as number)
      : null;
  } catch {
    return null;
  }
}
