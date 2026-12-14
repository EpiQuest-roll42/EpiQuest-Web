import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createMockMapRepository } from '../models/repositories/mockMapRepository';
import { MOCK_DEMO_CHARACTER, MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';

const campaignId = MOCK_DEMO_IDS.gameMasterCampaign;

async function createMap(repository = createMockMapRepository()) {
  const map = await repository.createMap(campaignId, {
    name: 'Les ruines',
    grid: { type: 'square', cols: 4, rows: 4 },
  });
  return { repository, map };
}

describe('createMockMapRepository', () => {
  it('starts with a campaign map containing the synthetic character and creature tokens', async () => {
    const repository = createMockMapRepository();

    await expect(repository.listMaps(MOCK_DEMO_IDS.playerCampaign)).resolves.toMatchObject({
      items: [{ id: MOCK_DEMO_IDS.map, name: 'Le vieux phare', active: true }],
      nextCursor: null,
    });
    await expect(repository.getMap(MOCK_DEMO_IDS.map)).resolves.toMatchObject({
      doors: [{ id: MOCK_DEMO_IDS.door, state: 'closed' }],
      tokens: [
        {
          kind: 'character',
          id: MOCK_DEMO_IDS.characterToken,
          characterId: MOCK_DEMO_CHARACTER.id,
        },
        { kind: 'creature', id: MOCK_DEMO_IDS.creatureToken, displayName: 'Brute des brumes' },
      ],
    });
  });

  it('creates campaign-scoped maps and returns independent copies', async () => {
    const repository = createMockMapRepository();
    const first = await repository.createMap(campaignId, {
      name: 'Les ruines',
      grid: { type: 'square', cols: 4, rows: 4 },
    });
    await repository.createMap('another-campaign', {
      name: 'La forêt',
      grid: { type: 'hex', cols: 8, rows: 8 },
    });
    first.name = 'Edited outside the repository';

    await expect(repository.getMap(first.id)).resolves.toMatchObject({
      name: 'Les ruines',
      grid: { type: 'square', cellSizeMeters: 1.5 },
      fog: { visible: { encoding: 'bitset', data: 'AAA=' } },
    });
    await expect(repository.listMaps(campaignId)).resolves.toMatchObject({
      items: [{ id: first.id, name: 'Les ruines', active: false }],
      nextCursor: null,
    });
    await expect(repository.listMaps(campaignId, { limit: 0 })).rejects.toBeInstanceOf(ApiError);
  });

  it('updates geometry with an ETag and rejects stale versions', async () => {
    const { repository, map } = await createMap();
    const updated = await repository.replaceMapGeometry(
      map.id,
      {
        walls: [{ from: { x: 0, y: 0 }, to: { x: 1, y: 0 } }],
        doors: [
          {
            from: { x: 1, y: 0 },
            to: { x: 2, y: 0 },
            state: 'closed',
            secret: false,
          },
        ],
        areas: [],
        decor: [],
      },
      '"1"',
    );
    expect(updated).toMatchObject({
      geometryVersion: 2,
      walls: [{ id: expect.any(String) }],
      doors: [{ state: 'closed', secret: false }],
    });

    const [door] = updated.doors;
    if (door === undefined) throw new Error('Expected the door to be created.');
    await expect(repository.updateDoor(map.id, door.id, { state: 'open' })).resolves.toMatchObject({
      state: 'open',
    });
    await expect(
      repository.replaceMapGeometry(map.id, { walls: [], doors: [], areas: [], decor: [] }, '"1"'),
    ).rejects.toMatchObject({ problem: { status: 412 } });
    await expect(
      repository.replaceMapGeometry(map.id, { walls: [], doors: [], areas: [], decor: [] }, ''),
    ).rejects.toMatchObject({ problem: { status: 428 } });
  });

  it('updates fog bitsets and supports templates and background tiles', async () => {
    const { repository, map } = await createMap();
    const singleCell = { encoding: 'bitset' as const, data: 'gA==' };

    await repository.updateFog(map.id, { action: 'reveal', cells: singleCell });
    await repository.updateFog(map.id, { action: 'hide', cells: singleCell });
    await expect(repository.getMap(map.id)).resolves.toMatchObject({
      fog: {
        visible: { data: 'AAA=' },
        explored: { data: 'gAA=' },
        manualHides: { data: 'gAA=' },
      },
    });
    await repository.updateFog(map.id, { action: 'reset' });
    await repository.updateMap(map.id, { revealAll: true });
    await expect(repository.getMap(map.id)).resolves.toMatchObject({
      fog: { visible: { data: '//8=' } },
    });

    const template = await repository.createMapTemplate(map.id, {
      area: { shape: 'sphere', sizeMeters: 3, origin: { x: 1, y: 1 } },
      label: 'Brume',
      public: true,
    });
    await expect(
      repository.updateMapTemplate(map.id, template.id, { label: 'Nuage' }),
    ).resolves.toMatchObject({ label: 'Nuage' });
    await repository.deleteMapTemplate(map.id, template.id);

    await repository.uploadMapBackground(
      map.id,
      new Blob([Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)]),
    );
    const tile = await repository.getMapTile(map.id, 0, 0);
    expect(tile.type).toBe('image/webp');
    await expect(tile.slice(8, 12).text()).resolves.toBe('WEBP');
    await expect(repository.getMapTile(map.id, 1, 0)).rejects.toMatchObject({
      problem: { status: 404 },
    });
  });

  it('manages creature tokens, hit points, and effects', async () => {
    const { repository, map } = await createMap();
    const token = await repository.createMapToken(map.id, {
      kind: 'creature',
      monsterId: 'mock-ogre',
      cell: { col: 1, row: 1 },
      hidden: false,
      layer: 'tokens',
      hitPointMethod: 'average',
    });
    expect(token).toMatchObject({
      kind: 'creature',
      hitPoints: { current: 6, max: 6 },
      monster: { id: 'mock-ogre' },
    });

    const moved = await repository.updateMapToken(map.id, token.id, {
      cell: { col: 2, row: 1 },
      displayName: 'Gronk',
    });
    expect(moved).toMatchObject({ cell: { col: 2, row: 1 }, displayName: 'Gronk' });
    await expect(
      repository.adjustCreatureHitPoints(map.id, token.id, {
        method: 'amount',
        kind: 'damage',
        amount: 2,
      }),
    ).resolves.toMatchObject({ hitPoints: { current: 4 } });

    const effect = await repository.addTokenEffect(map.id, token.id, {
      effect: { type: 'free', name: 'En feu', trigger: 'none' },
      hiddenFromPlayers: false,
    });
    await repository.removeTokenEffect(map.id, token.id, effect.id);
    await repository.deleteMapToken(map.id, token.id);
    await expect(repository.getMap(map.id)).resolves.toMatchObject({ tokens: [] });
  });
});
