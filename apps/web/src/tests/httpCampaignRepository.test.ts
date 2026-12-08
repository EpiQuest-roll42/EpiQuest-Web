import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../models/repositories/apiClient';
import { ApiError } from '../models/repositories/ApiError';
import { createHttpCampaignRepository } from '../models/repositories/httpCampaignRepository';

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  });
}

function stubFetch(response: Response) {
  const fetchMock = vi.fn<(request: Request) => Promise<Response>>(async () => response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function createRepository() {
  return createHttpCampaignRepository(createApiClient('https://api.example.test'));
}

const preview = {
  campaignName: 'Le Bastion des Marées',
  gm: { id: '00000000-0000-4000-8300-000000000001', username: 'CapitaineAzur' },
  playerCount: 3,
};

describe('http campaign repository invitations', () => {
  it('posts the code to /invitations/lookup, in the body and never in the address', async () => {
    const fetchMock = stubFetch(jsonResponse(200, preview));

    await expect(createRepository().lookupInvitation('7KQ2M-9XMAT')).resolves.toEqual(preview);
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.method).toBe('POST');
    expect(request?.url).toBe('https://api.example.test/invitations/lookup');
    await expect(request?.json()).resolves.toEqual({ code: '7KQ2M-9XMAT' });
  });

  it('throws an ApiError carrying the problem of a 404', async () => {
    stubFetch(jsonResponse(404, { type: '/problems/not-found', title: 'Not Found', status: 404 }));

    const error = await createRepository()
      .lookupInvitation('7KQ2M-9XMAT')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).problem.status).toBe(404);
  });

  it('posts the input to /campaigns/join and returns the player view', async () => {
    const campaign = {
      viewerRole: 'player',
      id: '00000000-0000-4000-8400-000000000001',
      name: preview.campaignName,
      gm: preview.gm,
      playerCount: 4,
      myCharacter: null,
      createdAt: '2026-11-05T19:00:00Z',
    };
    const fetchMock = stubFetch(jsonResponse(200, campaign));

    await expect(createRepository().join({ code: '7KQ2M-9XMAT' })).resolves.toEqual(campaign);
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.method).toBe('POST');
    expect(request?.url).toBe('https://api.example.test/campaigns/join');
    await expect(request?.json()).resolves.toEqual({ code: '7KQ2M-9XMAT' });
  });

  it('throws an ApiError carrying the already_member conflict', async () => {
    stubFetch(
      jsonResponse(409, {
        type: '/problems/conflict',
        title: 'Conflict',
        status: 409,
        errors: [{ field: 'code', code: 'already_member' }],
      }),
    );

    const error = await createRepository()
      .join({ code: '7KQ2M-9XMAT' })
      .catch((caught: unknown) => caught);

    expect((error as ApiError).problem).toMatchObject({
      status: 409,
      errors: [{ field: 'code', code: 'already_member' }],
    });
  });
});
