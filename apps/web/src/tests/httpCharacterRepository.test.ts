import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSummaryPage } from '../models/api/schema';
import { createHttpCharacterRepository } from '../models/repositories/httpCharacterRepository';
import { createTestApiClient, jsonResponse, stubFetch, TEST_API_URL } from './httpFixtures';

const PAGE: CharacterSummaryPage = {
  items: [
    {
      id: '00000000-0000-4000-8000-000000000021',
      name: 'Mira',
      status: 'active',
      level: 1,
      species: { id: 'mock-human', name: 'Voyageur' },
      class: { id: 'mock-guardian', name: 'Gardien' },
      campaign: null,
    },
  ],
  nextCursor: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('http character repository', () => {
  it('lists the characters of the user, with the cursor in the query string', async () => {
    const fetchMock = stubFetch(jsonResponse(200, PAGE));

    await expect(
      createHttpCharacterRepository(createTestApiClient()).list({ cursor: 'abc', limit: 10 }),
    ).resolves.toEqual(PAGE);
    expect(fetchMock.mock.calls[0]?.[0].method).toBe('GET');
    expect(fetchMock.mock.calls[0]?.[0].url).toBe(`${TEST_API_URL}/characters?cursor=abc&limit=10`);
  });
});
