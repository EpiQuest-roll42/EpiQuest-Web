import { describe, expect, it } from 'vitest';
import { createHttpSessionRepository } from '../models/repositories/httpSessionRepository';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import { createTestApiClient, jsonResponse, stubFetch } from './httpFixtures';

describe('session repositories', () => {
  it('returns the current user from the mock repository', async () => {
    const repository = createMockSessionRepository();

    await expect(repository.getCurrentUser()).resolves.toMatchObject({
      username: 'RolePlayMaster',
    });
  });

  it('can simulate an unauthenticated mock session', async () => {
    const repository = createMockSessionRepository(null);

    await expect(repository.getCurrentUser()).resolves.toBeNull();
  });

  it('treats an API 401 as an unauthenticated session', async () => {
    const fetchMock = stubFetch(
      jsonResponse(401, { type: '/problems/unauthorized', title: 'Unauthorized', status: 401 }),
    );
    const repository = createHttpSessionRepository(createTestApiClient());

    await expect(repository.getCurrentUser()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
