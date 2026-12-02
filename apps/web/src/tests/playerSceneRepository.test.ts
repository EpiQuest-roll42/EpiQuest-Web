import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../models/repositories/apiClient';
import { createHttpPlayerSceneRepository } from '../models/repositories/httpPlayerSceneRepository';
import { createMockPlayerSceneRepository } from '../models/repositories/mockPlayerSceneRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('player scene repositories', () => {
  it('returns a party-only initiative in the mock repository', async () => {
    const repository = createMockPlayerSceneRepository();

    await expect(
      repository.getScene(MOCK_DEMO_IDS.gameMasterCampaign, 'mock-display-token'),
    ).resolves.toMatchObject({
      view: 'party',
      round: 2,
      initiative: [
        { kind: 'character', name: 'Mira' },
        { kind: 'creature', displayName: 'Brute des brumes' },
      ],
      currentTurn: MOCK_DEMO_IDS.characterToken,
    });

    const scene = await repository.getScene(MOCK_DEMO_IDS.gameMasterCampaign, 'mock-display-token');
    expect(scene.initiative[0]).not.toHaveProperty('score');
  });

  it('requests the party scene with the display token and without cookies', async () => {
    let request: Request | undefined;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      request = input instanceof Request ? input : new Request(input);
      return new Response(
        JSON.stringify({
          view: 'party',
          activeMap: null,
          round: 2,
          initiative: [],
          currentTurn: null,
          document: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchMock);
    const repository = createHttpPlayerSceneRepository(
      createApiClient('https://api.example.test/api/v1'),
    );

    await expect(
      repository.getScene(MOCK_DEMO_IDS.gameMasterCampaign, 'display-token'),
    ).resolves.toMatchObject({ view: 'party' });
    expect(request?.url).toBe(
      `https://api.example.test/api/v1/campaigns/${MOCK_DEMO_IDS.gameMasterCampaign}/scene`,
    );
    expect(request?.headers.get('X-Display-Token')).toBe('display-token');
    expect(request?.credentials).toBe('omit');
  });

  it('rejects a GM scene instead of exposing it to the player display', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            view: 'gm',
            activeMap: null,
            round: null,
            initiative: [],
            currentTurn: null,
            document: null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const repository = createHttpPlayerSceneRepository(
      createApiClient('https://api.example.test/api/v1'),
    );

    await expect(
      repository.getScene(MOCK_DEMO_IDS.gameMasterCampaign, 'display-token'),
    ).rejects.toThrow("L'API n'a pas renvoyé la scène joueurs.");
  });
});
