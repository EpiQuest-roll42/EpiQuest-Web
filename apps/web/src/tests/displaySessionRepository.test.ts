import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../models/repositories/apiClient';
import { createHttpDisplaySessionRepository } from '../models/repositories/httpDisplaySessionRepository';
import { createMockDisplaySessionRepository } from '../models/repositories/mockDisplaySessionRepository';

afterEach(() => {
  vi.unstubAllGlobals();
});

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
    let requestedInput: RequestInfo | URL | undefined;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      requestedInput = input;
      return new Response(
        JSON.stringify({
          id: '00000000-0000-4000-8000-000000000051',
          token: 'display-token',
          expiresAt: '2026-11-03T22:00:00Z',
        }),
        {
          status: 201,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        },
      );
    });
    vi.stubGlobal('fetch', fetchMock);
    const repository = createHttpDisplaySessionRepository(
      createApiClient('https://api.example.test/api/v1'),
    );

    await expect(repository.create('00000000-0000-4000-8000-000000000011')).resolves.toMatchObject({
      token: 'display-token',
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(requestedInput).toBeInstanceOf(Request);
    expect(requestedInput).toMatchObject({
      url: 'https://api.example.test/api/v1/campaigns/00000000-0000-4000-8000-000000000011/display-sessions',
      method: 'POST',
      credentials: 'include',
    });
  });

  it('surfaces API errors when creating a display session', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            type: '/problems/forbidden',
            title: 'Forbidden',
            status: 403,
          }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const repository = createHttpDisplaySessionRepository(
      createApiClient('https://api.example.test/api/v1'),
    );

    await expect(repository.create('00000000-0000-4000-8000-000000000011')).rejects.toMatchObject({
      problem: { status: 403, title: 'Forbidden' },
    });
  });
});
