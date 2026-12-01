import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { MOCK_DEMO_CHARACTER, MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';

async function createActiveCharacter(repository = createMockCharacterRepository()) {
  const draft = await repository.create({ name: 'Mira' });
  const character = await repository.finalizeCreation(draft.id);
  return { repository, character };
}

describe('createMockCharacterRepository', () => {
  it('starts with the synthetic character linked to its campaign and SRD fixtures', async () => {
    const repository = createMockCharacterRepository();

    await expect(repository.get(MOCK_DEMO_IDS.character)).resolves.toMatchObject({
      name: MOCK_DEMO_CHARACTER.name,
      status: 'active',
      species: MOCK_DEMO_CHARACTER.species,
      class: MOCK_DEMO_CHARACTER.class,
      background: { id: 'mock-traveler' },
      campaign: { id: MOCK_DEMO_IDS.playerCampaign },
    });
  });

  it('creates isolated draft characters and returns independent copies', async () => {
    const repository = createMockCharacterRepository();
    const character = await repository.create({ name: 'Mira' });
    character.name = 'Edited outside the repository';

    await expect(repository.get(character.id)).resolves.toMatchObject({
      name: 'Mira',
      status: 'draft',
      creation: { completedSteps: [] },
    });
    await expect(repository.list({ status: 'draft' })).resolves.toMatchObject({
      items: [{ id: character.id, name: 'Mira', status: 'draft' }],
      nextCursor: null,
    });
    await expect(createMockCharacterRepository().get(character.id)).rejects.toMatchObject({
      problem: { type: '/problems/not-found', status: 404 },
    });
  });

  it('supports ability rolls and finalizes a draft into an active sheet', async () => {
    const repository = createMockCharacterRepository();
    const draft = await repository.create({ name: 'Mira' });
    const rolls = await repository.rollAbilityScores(draft.id);

    expect(rolls.rolls).toHaveLength(6);
    expect(rolls.rolls.every((roll) => roll.context?.type === 'abilityScore')).toBe(true);
    expect(rolls.rolls.every((roll) => roll.visibility === 'private')).toBe(true);
    await expect(repository.getCreationOptions(draft.id, 'abilities')).resolves.toMatchObject({
      abilities: {
        methods: ['pointBuy', 'standardArray', 'roll'],
        rolledValues: expect.any(Array),
      },
    });

    const finalized = await repository.finalizeCreation(draft.id);
    expect(finalized).toMatchObject({
      status: 'active',
      species: { id: 'human' },
      class: { id: 'fighter' },
      hitPoints: { current: expect.any(Number), max: expect.any(Number) },
    });
    expect(finalized).not.toHaveProperty('creation');
  });

  it('mutates active character state and exports a sheet', async () => {
    const { repository, character } = await createActiveCharacter();

    const damaged = await repository.adjustHitPoints(character.id, {
      method: 'amount',
      kind: 'damage',
      amount: 3,
    });
    const initialHitPoints = character.hitPoints?.current;
    expect(initialHitPoints).toBeDefined();
    expect(damaged.character.hitPoints?.current).toBe((initialHitPoints ?? 0) - 3);

    const effect = await repository.addEffect(character.id, {
      effect: { type: 'free', name: 'En feu', trigger: 'none' },
      hiddenFromPlayers: false,
    });
    await repository.removeEffect(character.id, effect.id);

    const inventory = await repository.addInventoryItem(character.id, {
      source: 'custom',
      customName: 'Potion',
      quantity: 1,
    });
    const [entry] = inventory.inventory;
    if (entry === undefined) {
      throw new Error('Expected the custom item to be added to the inventory.');
    }
    await repository.updateInventoryItem(character.id, entry.id, { quantity: 2, equipped: true });
    const updated = await repository.setCurrency(character.id, {
      cp: 1,
      sp: 2,
      ep: 3,
      gp: 4,
      pp: 5,
    });
    expect(updated.inventory[0]).toMatchObject({ quantity: 2, equipped: true });
    expect(updated.currency).toEqual({ cp: 1, sp: 2, ep: 3, gp: 4, pp: 5 });

    const check = await repository.rollCheck(character.id, { type: 'ability', key: 'str' });
    expect(check).toMatchObject({
      context: { type: 'ability', ref: 'str' },
      expression: '1d20+2',
    });
    const exported = await repository.exportCharacterSheet(character.id);
    await expect(exported.text()).resolves.toContain('"name": "Mira"');
  });

  it('rejects sheet actions for drafts and invalid pagination', async () => {
    const repository = createMockCharacterRepository();
    const draft = await repository.create({ name: 'Mira' });

    await expect(
      repository.adjustHitPoints(draft.id, { method: 'amount', kind: 'damage', amount: 1 }),
    ).rejects.toMatchObject({
      problem: { type: '/problems/conflict', status: 409 },
    });
    await expect(repository.list({ limit: 101 })).rejects.toBeInstanceOf(ApiError);
  });
});
