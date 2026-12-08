import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createHttpCampaignRepository } from '../models/repositories/httpCampaignRepository';
import {
  createTestApiClient,
  jsonResponse,
  rejectionOf,
  stubFetch,
  TEST_API_URL,
} from './httpFixtures';
import { TEST_INVITATION_PREVIEW as preview, TEST_JOINED_CAMPAIGN } from './fixtures';

function createRepository() {
  return createHttpCampaignRepository(createTestApiClient());
}

describe('http campaign repository invitations', () => {
  it('posts the code to /invitations/lookup, in the body and never in the address', async () => {
    const fetchMock = stubFetch(jsonResponse(200, preview));

    await expect(createRepository().lookupInvitation('7KQ2M-9XMAT')).resolves.toEqual(preview);
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.method).toBe('POST');
    expect(request?.url).toBe(`${TEST_API_URL}/invitations/lookup`);
    await expect(request?.json()).resolves.toEqual({ code: '7KQ2M-9XMAT' });
  });

  it('throws an ApiError carrying the problem of a 404', async () => {
    stubFetch(jsonResponse(404, { type: '/problems/not-found', title: 'Not Found', status: 404 }));

    const error = await rejectionOf(createRepository().lookupInvitation('7KQ2M-9XMAT'));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).problem.status).toBe(404);
  });

  it('posts the input to /campaigns/join and returns the player view', async () => {
    const campaign = TEST_JOINED_CAMPAIGN;
    const fetchMock = stubFetch(jsonResponse(200, campaign));

    await expect(createRepository().join({ code: '7KQ2M-9XMAT' })).resolves.toEqual(campaign);
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.method).toBe('POST');
    expect(request?.url).toBe(`${TEST_API_URL}/campaigns/join`);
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

    const error = await rejectionOf(createRepository().join({ code: '7KQ2M-9XMAT' }));

    expect((error as ApiError).problem).toMatchObject({
      status: 409,
      errors: [{ field: 'code', code: 'already_member' }],
    });
  });
});
