import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../models/repositories/apiClient';
import { createHttpPlayerRollRepository } from '../models/repositories/httpPlayerRollRepository';
import { createMockPlayerRollRepository } from '../models/repositories/mockPlayerRollRepository';
import { createMockRollResult } from '../models/repositories/mockDice';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('player roll repositories', () => {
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
    let request: Request | undefined;
    const roll = createMockRollResult('1d20+2', {
      id: MOCK_DEMO_IDS.playerPublicRoll1,
      visibility: 'public',
      campaignId: MOCK_DEMO_IDS.gameMasterCampaign,
    });
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      request = input instanceof Request ? input : new Request(input);
      return new Response(JSON.stringify({ items: [roll], nextCursor: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const repository = createHttpPlayerRollRepository(
      createApiClient('https://api.example.test/api/v1'),
    );

    await expect(
      repository.listLatestPublicRolls(MOCK_DEMO_IDS.gameMasterCampaign, 'display-token'),
    ).resolves.toEqual([roll]);
    expect(request?.url).toBe(
      `https://api.example.test/api/v1/campaigns/${MOCK_DEMO_IDS.gameMasterCampaign}/rolls?limit=5`,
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
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ items: [privateRoll], nextCursor: null }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );
    const repository = createHttpPlayerRollRepository(
      createApiClient('https://api.example.test/api/v1'),
    );

    await expect(
      repository.listLatestPublicRolls(MOCK_DEMO_IDS.gameMasterCampaign, 'display-token'),
    ).rejects.toThrow("L'API a renvoyé un jet non public à la vue joueurs.");
  });
});
