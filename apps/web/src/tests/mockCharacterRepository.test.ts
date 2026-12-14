import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { MOCK_DEMO_CHARACTER, MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';

async function createActiveCharacter(repository = createMockCharacterRepository()) {
  const draft = await repository.create({ name: 'Mira' });
  await repository.updateCreation(draft.id, {
    abilityMethod: 'standardArray',
    abilityAssignment: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
    choices: [
      { groupId: 'species', optionIds: ['mock-stoneborn'] },
      { groupId: 'class', optionIds: ['mock-guardian'] },
      { groupId: 'background', optionIds: ['mock-traveler'] },
      { groupId: 'mock-traveler-languages', optionIds: ['runic', 'deep'] },
      { groupId: 'mock-guardian-skills', optionIds: ['athletics', 'perception'] },
      { groupId: 'mock-guardian-armor', optionIds: ['chain-coat'] },
      { groupId: 'mock-guardian-weapons', optionIds: ['two-hatchets'] },
    ],
  });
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

  it('starts with a draft character whose species and class are chosen', async () => {
    const repository = createMockCharacterRepository();

    await expect(repository.get(MOCK_DEMO_IDS.draftCharacter)).resolves.toMatchObject({
      name: 'Isolde',
      status: 'draft',
      species: { id: 'mock-sylvan' },
      class: { id: 'mock-weaver' },
      abilities: null,
      creation: { abilityMethod: null, completedSteps: ['species', 'class'] },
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
      items: [
        { id: MOCK_DEMO_IDS.draftCharacter, name: 'Isolde', status: 'draft' },
        { id: character.id, name: 'Mira', status: 'draft' },
      ],
      nextCursor: null,
    });
    await expect(createMockCharacterRepository().get(character.id)).rejects.toMatchObject({
      problem: { type: '/problems/not-found', status: 404 },
    });
  });

  it('rolls the ability scores on the server and only accepts them with the roll method', async () => {
    const repository = createMockCharacterRepository();
    const draft = await repository.create({ name: 'Mira' });
    const { rolls } = await repository.rollAbilityScores(draft.id);

    expect(rolls).toHaveLength(6);
    expect(rolls.every((roll) => roll.context?.type === 'abilityScore')).toBe(true);
    expect(rolls.every((roll) => roll.visibility === 'private')).toBe(true);
    const options = await repository.getCreationOptions(draft.id, 'abilities');
    const rolled = options.abilities?.rolledValues ?? [];
    expect(rolled).toEqual(rolls.map(({ total }) => total));
    expect(options.abilities).toMatchObject({
      methods: ['pointBuy', 'standardArray', 'roll'],
      pointBuyBudget: 27,
      standardArray: [15, 14, 13, 12, 10, 8],
    });

    const [str = 0, dex = 0, con = 0, int = 0, wis = 0, cha = 0] = rolled;
    await expect(
      repository.updateCreation(draft.id, {
        abilityMethod: 'roll',
        abilityAssignment: { str: 18, dex, con, int, wis, cha: cha === 18 ? 17 : cha },
      }),
    ).rejects.toMatchObject({
      problem: { errors: [{ field: 'abilityAssignment', code: 'not_rolled_values' }] },
    });
    const updated = await repository.updateCreation(draft.id, {
      abilityMethod: 'roll',
      abilityAssignment: { str, dex, con, int, wis, cha },
    });
    expect(updated.abilities?.str.score).toBe(str);
    expect(updated.creation?.completedSteps).toEqual(['abilities']);
  });

  it('refuses a point buy over 27 points and a choice outside the options', async () => {
    const repository = createMockCharacterRepository();
    const draft = await repository.create({ name: 'Mira' });

    await expect(
      repository.updateCreation(draft.id, {
        abilityMethod: 'pointBuy',
        abilityAssignment: { str: 15, dex: 15, con: 15, int: 15, wis: 8, cha: 8 },
      }),
    ).rejects.toMatchObject({
      problem: { errors: [{ field: 'abilityAssignment', code: 'points_exceeded' }] },
    });
    await expect(
      repository.updateCreation(draft.id, {
        choices: [{ groupId: 'species', optionIds: ['high-elf'] }],
      }),
    ).rejects.toMatchObject({
      problem: { errors: [{ field: 'choices.species', code: 'choice_not_allowed' }] },
    });
    await expect(
      repository.updateCreation(draft.id, {
        choices: [{ groupId: 'mock-guardian-skills', optionIds: ['athletics'] }],
      }),
    ).rejects.toMatchObject({ problem: { status: 400 } });
  });

  it('describes each step with choice groups and recomputes the sheet after each choice', async () => {
    const repository = createMockCharacterRepository();
    const draft = await repository.create({ name: 'Mira' });
    expect(draft.creation?.warnings.map(({ code }) => code)).toContain('species_not_chosen');

    const species = await repository.getCreationOptions(draft.id, 'species');
    expect(species.groups[0]).toMatchObject({ id: 'species', choose: 1, chosen: [] });
    expect(species.groups[0]?.options.map(({ id }) => id)).toEqual([
      'mock-human',
      'mock-sylvan',
      'mock-stoneborn',
      'mock-tidekin',
    ]);

    await repository.updateCreation(draft.id, {
      choices: [{ groupId: 'species', optionIds: ['mock-tidekin'] }],
    });
    const withSpecies = await repository.getCreationOptions(draft.id, 'species');
    expect(withSpecies.groups.map(({ id, choose }) => [id, choose])).toEqual([
      ['species', 1],
      ['mock-tidekin-abilities', 2],
    ]);
    await expect(repository.getCreationOptions(draft.id, 'proficiencies')).resolves.toMatchObject({
      groups: [],
    });

    const sheet = await repository.updateCreation(draft.id, {
      abilityMethod: 'pointBuy',
      abilityAssignment: { str: 8, dex: 14, con: 13, int: 15, wis: 10, cha: 12 },
      choices: [
        { groupId: 'mock-tidekin-abilities', optionIds: ['int', 'con'] },
        { groupId: 'class', optionIds: ['mock-weaver'] },
      ],
    });
    expect(sheet.abilities).toMatchObject({
      int: { score: 16, modifier: 3 },
      con: { score: 14, modifier: 2 },
      cha: { score: 14, modifier: 2 },
    });
    expect(sheet.hitPoints).toEqual({ current: 8, max: 8, temporary: 0 });
    expect(sheet.speed).toBe(7.5);
    expect(
      sheet.savingThrows.filter(({ proficient }) => proficient).map(({ ability }) => ability),
    ).toEqual(['int', 'wis']);
    expect(sheet.spellcasting).toMatchObject({ ability: 'int', saveDc: 13, attackBonus: 5 });

    const spells = await repository.getCreationOptions(draft.id, 'spells');
    expect(spells.groups.map(({ id, choose }) => [id, choose])).toEqual([
      ['mock-weaver-cantrips', 3],
      ['mock-weaver-spells', 2],
    ]);
  });

  it('refuses to finalize an incomplete draft, then finalizes a complete one', async () => {
    const repository = createMockCharacterRepository();
    const draft = await repository.create({ name: 'Mira' });
    await expect(repository.finalizeCreation(draft.id)).rejects.toMatchObject({
      problem: { status: 400, errors: [{ code: 'creation_incomplete' }] },
    });

    const { character } = await createActiveCharacter(repository);
    expect(character).toMatchObject({
      status: 'active',
      species: { id: 'mock-stoneborn' },
      class: { id: 'mock-guardian' },
      hitPoints: { current: 12, max: 12 },
      armorClass: { value: 16 },
      spellcasting: null,
    });
    expect(character).not.toHaveProperty('creation');
  });

  it('projects a sheet for its owner, the game master and the other players', async () => {
    const repository = createMockCharacterRepository();

    const own = await repository.get(MOCK_DEMO_IDS.character);
    expect(own.view).toBe('owner');
    expect(
      own.view === 'owner' && own.effects.map(({ hiddenFromPlayers }) => hiddenFromPlayers),
    ).toEqual([false]);

    const supervised = await repository.get(MOCK_DEMO_IDS.arwen);
    expect(supervised.view).toBe('gm');
    expect(supervised).not.toHaveProperty('notes');
    await expect(repository.list({ limit: 100 })).resolves.not.toMatchObject({
      items: expect.arrayContaining([expect.objectContaining({ id: MOCK_DEMO_IDS.arwen })]),
    });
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
      expression: '1d20+3',
    });
    const skillCheck = await repository.rollCheck(character.id, {
      type: 'skill',
      key: 'athletics',
    });
    expect(skillCheck.expression).toBe('1d20+5');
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
