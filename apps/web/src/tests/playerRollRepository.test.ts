import { describe, expect, it } from 'vitest';
import { createHttpPlayerRollRepository } from '../models/repositories/httpPlayerRollRepository';
import { createMockPlayerRollRepository } from '../models/repositories/mockPlayerRollRepository';
import { createMockRollResult } from '../models/repositories/mockDice';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { createMockTableState } from '../models/repositories/mockTableState';
import { createTestApiClient, jsonResponse, stubFetch, TEST_API_URL } from './httpFixtures';

describe('player roll repositories', () => {
  it('returns only the public rolls of the shared table', async () => {
    const repository = createMockPlayerRollRepository(createMockTableState());

    const rolls = await repository.listLatestPublicRolls(
      MOCK_DEMO_IDS.gameMasterCampaign,
      'display-token',
    );

    expect(rolls.map(({ expression }) => expression)).toEqual(['1d20+7', '1d8+3']);
    expect(rolls.every(({ visibility }) => visibility === 'public')).toBe(true);
  });

  it('returns the five latest public demo rolls', async () => {
    const repository = createMockPlayerRollRepository();

    const rolls = await repository.listLatestPublicRolls(
      MOCK_DEMO_IDS.gameMasterCampaign,
      'mock-display-token',
    );

    expect(rolls).toHaveLength(5);
    expect(rolls.every((roll) => roll.visibility === 'public')).toBe(true);
    expect(rolls.map((roll) => roll.id)).toEqual([
      MOCK_DEMO_IDS.playerPublicRoll1,
      MOCK_DEMO_IDS.playerPublicRoll2,
      MOCK_DEMO_IDS.playerPublicRoll3,
      MOCK_DEMO_IDS.playerPublicRoll4,
      MOCK_DEMO_IDS.playerPublicRoll5,
    ]);
    expect(rolls.map((roll) => roll.createdAt)).toEqual([
      '2026-12-02T15:58:00Z',
      '2026-12-02T15:55:00Z',
      '2026-12-02T15:51:00Z',
      '2026-12-02T15:46:00Z',
      '2026-12-02T15:40:00Z',
    ]);
  });

  it('requests five rolls with the display token and without cookies', async () => {
    const roll = createMockRollResult('1d20+2', {
      id: MOCK_DEMO_IDS.playerPublicRoll1,
      visibility: 'public',
      campaignId: MOCK_DEMO_IDS.gameMasterCampaign,
    });
    const fetchMock = stubFetch(jsonResponse(200, { items: [roll], nextCursor: null }));
    const repository = createHttpPlayerRollRepository(createTestApiClient());

    await expect(
      repository.listLatestPublicRolls(MOCK_DEMO_IDS.gameMasterCampaign, 'display-token'),
    ).resolves.toEqual([roll]);
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.url).toBe(
      `${TEST_API_URL}/campaigns/${MOCK_DEMO_IDS.gameMasterCampaign}/rolls?limit=5`,
    );
    expect(request?.headers.get('X-Display-Token')).toBe('display-token');
    expect(request?.credentials).toBe('omit');
  });

  it('rejects a response that contains a non-public roll', async () => {
    const privateRoll = createMockRollResult('1d20+2', {
      id: MOCK_DEMO_IDS.playerPublicRoll1,
      visibility: 'private',
      campaignId: MOCK_DEMO_IDS.gameMasterCampaign,
    });
    stubFetch(jsonResponse(200, { items: [privateRoll], nextCursor: null }));
    const repository = createHttpPlayerRollRepository(createTestApiClient());

    await expect(
      repository.listLatestPublicRolls(MOCK_DEMO_IDS.gameMasterCampaign, 'display-token'),
    ).rejects.toThrow("L'API a renvoyé un jet non public à la vue joueurs.");
  });
});
