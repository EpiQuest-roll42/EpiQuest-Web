import { describe, expect, it } from 'vitest';
import { createHttpPlayerSceneRepository } from '../models/repositories/httpPlayerSceneRepository';
import { createMockPlayerSceneRepository } from '../models/repositories/mockPlayerSceneRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { createMockTableState } from '../models/repositories/mockTableState';
import { createTestApiClient, jsonResponse, stubFetch, TEST_API_URL } from './httpFixtures';

describe('player scene repositories', () => {
  it('projects the shared table for the display, without its hidden creatures', async () => {
    const state = createMockTableState();
    const repository = createMockPlayerSceneRepository(state);

    const scene = await repository.getScene(MOCK_DEMO_IDS.gameMasterCampaign, 'display-token');

    expect(scene).toMatchObject({ view: 'party', round: 3, document: { view: 'party' } });
    expect(JSON.stringify(scene)).not.toContain('Rat des cendres');
    expect(JSON.stringify(scene)).not.toContain('gmNotes');
    await expect(repository.getScene('unknown-campaign', 'display-token')).rejects.toMatchObject({
      problem: { status: 404 },
    });
  });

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

  it('returns a party map without GM-only data in the mock repository', async () => {
    const repository = createMockPlayerSceneRepository();
    const scene = await repository.getScene(MOCK_DEMO_IDS.gameMasterCampaign, 'mock-display-token');

    expect(scene.activeMap).toMatchObject({
      view: 'party',
      name: 'Le vieux phare',
      fog: {
        visible: { encoding: 'bitset' },
        explored: { encoding: 'bitset' },
      },
      tokens: [
        { kind: 'character', name: 'Mira' },
        { kind: 'creature', displayName: 'Brute des brumes', healthState: 'wounded' },
      ],
    });

    const map = scene.activeMap;
    expect(map).not.toBeNull();
    if (map === null) {
      throw new Error('The demo player scene should contain a map.');
    }

    const creature = map.tokens.find((token) => token.kind === 'creature');
    expect(creature).not.toHaveProperty('hitPoints');
    expect(creature).not.toHaveProperty('monster');
    expect(map.walls[0]).not.toHaveProperty('id');
    expect(map.doors[0]).not.toHaveProperty('secret');
  });

  it('requests the party scene with the display token and without cookies', async () => {
    const fetchMock = stubFetch(
      jsonResponse(200, {
        view: 'party',
        activeMap: null,
        round: 2,
        initiative: [],
        currentTurn: null,
        document: null,
      }),
    );
    const repository = createHttpPlayerSceneRepository(createTestApiClient());

    await expect(
      repository.getScene(MOCK_DEMO_IDS.gameMasterCampaign, 'display-token'),
    ).resolves.toMatchObject({ view: 'party' });
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.url).toBe(
      `${TEST_API_URL}/campaigns/${MOCK_DEMO_IDS.gameMasterCampaign}/scene`,
    );
    expect(request?.headers.get('X-Display-Token')).toBe('display-token');
    expect(request?.credentials).toBe('omit');
  });

  it('rejects a GM scene instead of exposing it to the player display', async () => {
    stubFetch(
      jsonResponse(200, {
        view: 'gm',
        activeMap: null,
        round: null,
        initiative: [],
        currentTurn: null,
        document: null,
      }),
    );
    const repository = createHttpPlayerSceneRepository(createTestApiClient());

    await expect(
      repository.getScene(MOCK_DEMO_IDS.gameMasterCampaign, 'display-token'),
    ).rejects.toThrow("L'API n'a pas renvoyé la scène joueurs.");
  });
});
