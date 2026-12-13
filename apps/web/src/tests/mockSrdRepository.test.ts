import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createMockSrdRepository } from '../models/repositories/mockSrdRepository';

describe('createMockSrdRepository', () => {
  it('lists summaries and returns independent SRD details', async () => {
    const repository = createMockSrdRepository();
    const speciesPage = await repository.listSpecies();
    expect(speciesPage.items.map(({ name }) => name)).toEqual([
      'Voyageur',
      'Sylvain des cimes',
      'Né-de-pierre',
      'Enfant des marées',
    ]);
    expect(speciesPage.items[3]).toEqual({
      id: 'mock-tidekin',
      name: 'Enfant des marées',
      family: 'mock-tidekin',
      size: 'small',
      speedMeters: 7.5,
      abilityBonuses: [{ ability: 'cha', value: 2 }],
    });
    await expect(repository.listClasses()).resolves.toMatchObject({
      items: [
        {
          id: 'mock-guardian',
          hitDie: 'd10',
          armorCategories: ['light', 'medium', 'heavy', 'shield'],
        },
        { id: 'mock-pathfinder', hitDie: 'd10', armorCategories: ['light', 'medium', 'shield'] },
        { id: 'mock-weaver', hitDie: 'd6', armorCategories: [] },
        { id: 'mock-cantor', hitDie: 'd8', armorCategories: ['light', 'medium', 'shield'] },
      ],
    });
    await expect(repository.listBackgrounds()).resolves.toEqual({
      items: [{ id: 'mock-traveler', name: 'Voyageur' }],
      nextCursor: null,
    });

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
        classId: 'mock-weaver',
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
    await expect(repository.listItems({ category: 'armor', q: 'bouclier' })).resolves.toEqual({
      items: [{ id: 'mock-round-shield', name: 'Bouclier rond', category: 'armor', rarity: null }],
      nextCursor: null,
    });
    await expect(repository.listSpells({ classId: 'mock-guardian' })).resolves.toEqual({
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

  it('lists the monsters by name, filtered by name, type, size and challenge rating', async () => {
    const repository = createMockSrdRepository();
    const names = async (params?: Parameters<typeof repository.listMonsters>[0]) =>
      (await repository.listMonsters(params)).items.map(({ name }) => name);

    expect((await names()).slice(0, 3)).toEqual([
      'Brigand des marais',
      'Colosse des collines',
      'Dragonnet de givre',
    ]);
    await expect(names({ q: 'LOUP' })).resolves.toEqual(['Loup des brumes']);
    await expect(names({ type: 'beast' })).resolves.toEqual(['Loup des brumes', 'Rat des cendres']);
    await expect(names({ size: 'huge' })).resolves.toEqual(['Ver des dunes']);
    await expect(names({ crMin: 2, crMax: 4 })).resolves.toEqual([
      'Colosse des collines',
      'Dragonnet de givre',
      'Spectre du phare',
    ]);
    await expect(names({ sort: 'cr', crMax: 0.5 })).resolves.toEqual([
      'Rat des cendres',
      'Brigand des marais',
      'Loup des brumes',
      'Ondine des rivières',
    ]);
  });

  it('paginates the monsters and returns an independent stat block', async () => {
    const repository = createMockSrdRepository();
    const firstPage = await repository.listMonsters({ limit: 4 });
    const secondPage = await repository.listMonsters({
      limit: 4,
      cursor: firstPage.nextCursor ?? '',
    });
    expect(firstPage.items).toHaveLength(4);
    expect(secondPage.items[0]?.id).not.toBe(firstPage.items[0]?.id);

    const monster = await repository.getMonster('mock-hill-colossus');
    expect(monster).toMatchObject({ challengeRating: 2, xp: 450, hitDice: '7d10+21' });
    monster.name = 'Edited outside the repository';
    await expect(repository.getMonster('mock-hill-colossus')).resolves.toMatchObject({
      name: 'Colosse des collines',
    });
    await expect(repository.getMonster('missing')).rejects.toMatchObject({
      problem: { status: 404, instance: '/srd/monsters/missing' },
    });
  });
});
