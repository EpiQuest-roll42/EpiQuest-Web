import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { mockApiError, paginate } from '../models/repositories/mockApi';
import { rejectionOf } from './httpFixtures';

const VALUES = Array.from({ length: 25 }, (_, index) => ({ index }));

describe('mock api', () => {
  it('builds the problem the API returns for a status', () => {
    const error = mockApiError(409, 'The username is already in use.', '/users/me', [
      { field: 'username', code: 'already_taken' },
    ]);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.problem).toEqual({
      type: '/problems/conflict',
      title: 'Conflict',
      status: 409,
      detail: 'The username is already in use.',
      instance: '/users/me',
      errors: [{ field: 'username', code: 'already_taken' }],
    });
    expect(mockApiError(404, 'Not found.', '/maps/1').problem).not.toHaveProperty('errors');
  });

  it('returns 20 items by default, then the next page from the cursor', () => {
    const first = paginate(VALUES, undefined, '/test');
    const second = paginate(VALUES, { cursor: first.nextCursor ?? undefined }, '/test');

    expect(first.items).toHaveLength(20);
    expect(first.nextCursor).toBe('20');
    expect(second.items.map(({ index }) => index)).toEqual([20, 21, 22, 23, 24]);
    expect(second.nextCursor).toBeNull();
  });

  it('returns copies, which the caller cannot use to change the mock', () => {
    const { items } = paginate(VALUES, { limit: 1 }, '/test');
    items[0]!.index = 99;

    expect(VALUES[0]?.index).toBe(0);
  });

  it.each([{ cursor: 'abc' }, { cursor: '-1' }, { limit: 0 }, { limit: 101 }, { limit: 1.5 }])(
    'refuses %o with the 400 of the API',
    async (params) => {
      const error = await rejectionOf(
        Promise.resolve().then(() => paginate(VALUES, params, '/test')),
      );

      expect(error).toMatchObject({
        problem: { status: 400, detail: 'The cursor or limit is invalid.', instance: '/test' },
      });
    },
  );
});
