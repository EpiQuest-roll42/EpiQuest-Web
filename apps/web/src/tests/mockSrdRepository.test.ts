import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createMockSrdRepository } from '../models/repositories/mockSrdRepository';

describe('createMockSrdRepository', () => {
  it('lists summaries and returns independent SRD details', async () => {
    const repository = createMockSrdRepository();
    const speciesPage = await repository.listSpecies();
    expect(speciesPage.items).toMatchObject([{ id: 'mock-human', name: 'Voyageur' }]);

    const species = await repository.getSpecies('mock-human');
    species.name = 'Edited outside the repository';
    await expect(repository.getSpecies('mock-human')).resolves.toMatchObject({
      name: 'Voyageur',
    });

    await expect(repository.getClass('missing')).rejects.toMatchObject({
      problem: { type: '/problems/not-found', status: 404 },
    });
  });

  it('applies spell and item filters before pagination', async () => {
    const repository = createMockSrdRepository();
    await expect(
      repository.listSpells({
        q: 'LU',
        level: 0,
        classId: 'mock-guardian',
        concentration: false,
        ritual: false,
      }),
    ).resolves.toMatchObject({ items: [{ id: 'mock-lumen' }], nextCursor: null });
    await expect(
      repository.listItems({ category: 'magicItem', rarity: 'common' }),
    ).resolves.toMatchObject({
      items: [{ id: 'mock-wayfinder-charm', rarity: 'common' }],
      nextCursor: null,
    });
    await expect(repository.listItems({ category: 'armor' })).resolves.toMatchObject({
      items: [],
      nextCursor: null,
    });
  });

  it('returns typed list pages and contract-shaped pagination errors', async () => {
    const repository = createMockSrdRepository();
    await expect(repository.listBackgrounds({ limit: 0 })).rejects.toBeInstanceOf(ApiError);
    await expect(repository.listConditions()).resolves.toMatchObject({
      items: [{ id: 'mock-dazed', name: 'Étourdi' }],
      nextCursor: null,
    });
    await expect(repository.getAttribution()).resolves.toMatchObject({
      license: 'CC-BY-4.0',
      dataSource: { license: 'MIT' },
    });
  });
});
