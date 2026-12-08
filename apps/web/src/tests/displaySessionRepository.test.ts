import { describe, expect, it } from 'vitest';
import { createHttpDisplaySessionRepository } from '../models/repositories/httpDisplaySessionRepository';
import { createMockDisplaySessionRepository } from '../models/repositories/mockDisplaySessionRepository';
import { createTestApiClient, jsonResponse, stubFetch, TEST_API_URL } from './httpFixtures';

describe('display session repositories', () => {
  it('creates a display session with the mock repository', async () => {
    const repository = createMockDisplaySessionRepository();

    const session = await repository.create('00000000-0000-4000-8000-000000000011');
    expect(session).toMatchObject({
      id: expect.any(String),
      token: expect.any(String),
    });
    expect(Date.parse(session.expiresAt)).toBeGreaterThan(Date.now());
  });

  it('creates a display session for a campaign through the API', async () => {
    const fetchMock = stubFetch(
      jsonResponse(201, {
        id: '00000000-0000-4000-8000-000000000051',
        token: 'display-token',
        expiresAt: '2026-11-03T22:00:00Z',
      }),
    );
    const repository = createHttpDisplaySessionRepository(createTestApiClient());

    await expect(repository.create('00000000-0000-4000-8000-000000000011')).resolves.toMatchObject({
      token: 'display-token',
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]?.[0]).toMatchObject({
      url: `${TEST_API_URL}/campaigns/00000000-0000-4000-8000-000000000011/display-sessions`,
      method: 'POST',
      credentials: 'include',
    });
  });

  it('surfaces API errors when creating a display session', async () => {
    stubFetch(jsonResponse(403, { type: '/problems/forbidden', title: 'Forbidden', status: 403 }));
    const repository = createHttpDisplaySessionRepository(createTestApiClient());

    await expect(repository.create('00000000-0000-4000-8000-000000000011')).rejects.toMatchObject({
      problem: { status: 403, title: 'Forbidden' },
    });
  });
});
