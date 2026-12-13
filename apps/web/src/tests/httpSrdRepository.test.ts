import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MonsterSummaryPage } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { createHttpSrdRepository } from '../models/repositories/httpSrdRepository';
import { MOCK_MONSTERS } from '../models/repositories/mockMonsters';
import {
  createTestApiClient,
  jsonResponse,
  rejectionOf,
  stubFetch,
  TEST_API_URL,
} from './httpFixtures';

const EMPTY_PAGE: MonsterSummaryPage = { items: [], nextCursor: null };

function createRepository() {
  return createHttpSrdRepository(createTestApiClient());
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('http SRD repository', () => {
  it('lists the SRD conditions', async () => {
    const page = { items: [{ id: 'poisoned', name: 'Empoisonné' }], nextCursor: null };
    const fetchMock = stubFetch(jsonResponse(200, page));

    await expect(createRepository().listConditions({ limit: 100 })).resolves.toEqual(page);
    const url = new URL(fetchMock.mock.calls[0]?.[0].url ?? '');
    expect(`${url.origin}${url.pathname}`).toBe(`${TEST_API_URL}/srd/conditions`);
    expect(url.searchParams.get('limit')).toBe('100');
  });

  it('sends the monster filters in the query string', async () => {
    const fetchMock = stubFetch(jsonResponse(200, EMPTY_PAGE));

    await expect(
      createRepository().listMonsters({
        q: 'ogre',
        type: 'giant',
        size: 'large',
        crMin: 2,
        crMax: 4,
      }),
    ).resolves.toEqual(EMPTY_PAGE);
    const url = new URL(fetchMock.mock.calls[0]?.[0].url ?? '');
    expect(`${url.origin}${url.pathname}`).toBe(`${TEST_API_URL}/srd/monsters`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: 'ogre',
      type: 'giant',
      size: 'large',
      crMin: '2',
      crMax: '4',
    });
  });

  it('reads one stat block by its rule identifier', async () => {
    const monster = MOCK_MONSTERS[0];
    const fetchMock = stubFetch(jsonResponse(200, monster));

    await expect(createRepository().getMonster('mock-ash-rat')).resolves.toEqual(monster);
    expect(fetchMock.mock.calls[0]?.[0].url).toBe(`${TEST_API_URL}/srd/monsters/mock-ash-rat`);
  });

  it('reads the attribution notice', async () => {
    const attribution = { text: 'Mention', license: 'CC-BY-4.0' };
    const fetchMock = stubFetch(jsonResponse(200, attribution));

    await expect(createRepository().getAttribution()).resolves.toEqual(attribution);
    expect(fetchMock.mock.calls[0]?.[0].url).toBe(`${TEST_API_URL}/srd/attribution`);
  });

  it('throws an ApiError carrying the problem of a 404', async () => {
    stubFetch(jsonResponse(404, { type: '/problems/not-found', title: 'Not Found', status: 404 }));

    const error = await rejectionOf(createRepository().getMonster('missing'));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).problem.status).toBe(404);
  });
});
