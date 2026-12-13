import { describe, expect, it } from 'vitest';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import {
  createMockCampaignSessionRepository,
  createMockCombatRepository,
  createMockDocumentRepository,
  createMockJournalRepository,
  createMockPreparationRepositories,
  createMockSceneRepository,
  createMockTableDiceRepository,
} from '../models/repositories/mockTableRepositories';
import {
  createMockTableState,
  isCharacterInCombat,
  MOCK_TABLE_IDS,
  MOCK_TABLE_USER,
  partyScene,
  projectJournal,
} from '../models/repositories/mockTableState';

const GM_CAMPAIGN = MOCK_DEMO_IDS.gameMasterCampaign;
const PLAYER_CAMPAIGN = MOCK_DEMO_IDS.playerCampaign;

function table() {
  const state = createMockTableState();
  return {
    scenes: createMockSceneRepository(state),
    sessions: createMockCampaignSessionRepository(state),
    journal: createMockJournalRepository(state),
    documents: createMockDocumentRepository(state),
    dice: createMockTableDiceRepository(state),
    combats: createMockCombatRepository(state),
    ...createMockPreparationRepositories(state),
  };
}

describe('per-viewer projection of the table', () => {
  it('gives the game master the whole scene', async () => {
    const scene = await table().scenes.getScene(GM_CAMPAIGN);

    expect(scene).toMatchObject({ view: 'gm', round: 3, currentTurn: MOCK_TABLE_IDS.gorakToken });
    expect(scene.initiative).toHaveLength(4);
    expect(JSON.stringify(scene)).toContain('Rat des cendres');
  });

  it('never sends hidden creatures, secret doors, private areas or the GM layer to a player', async () => {
    const scene = await table().scenes.getScene(PLAYER_CAMPAIGN);
    const sent = JSON.stringify(scene);

    expect(scene.view).toBe('party');
    expect(sent).not.toContain('Spectre du phare');
    expect(sent).not.toContain('Crypte du gardien');
    expect(sent).not.toContain('trap');
    expect(sent).not.toContain('Marqué par la lanterne');
    expect(sent).not.toContain('hitPoints":{"current":6');
    expect(sent).not.toContain('secret');
    expect(sent).not.toContain('gmNotes');
    expect(scene.activeMap?.doors).toHaveLength(1);
    expect(scene.activeMap?.tokens.map((token) => token.kind)).toEqual(['character', 'creature']);
    expect(scene.activeMap?.tokens[1]).toMatchObject({
      displayName: 'Brute des brumes',
      healthState: 'wounded',
      conditions: [],
    });
    expect(scene.document).toMatchObject({ view: 'party', title: 'Carte au trésor déchirée' });
  });

  it('removes the hidden rolls and the private rolls of others from the journal of a player', async () => {
    const page = await table().journal.listJournal(PLAYER_CAMPAIGN);

    expect(page.view).toBe('party');
    const rolls = page.items.flatMap((entry) => (entry.type === 'roll' ? [entry.roll] : []));
    expect(rolls.map(({ visibility }) => visibility)).toEqual(['public', 'public']);
  });

  it('only lists the revealed documents for a player, without the notes of the GM', async () => {
    const page = await table().documents.listDocuments(PLAYER_CAMPAIGN);

    expect(page).toMatchObject({ view: 'party', items: [{ title: 'Carte au trésor déchirée' }] });
    expect(JSON.stringify(page)).not.toContain('Journal du gardien');
    expect(JSON.stringify(page)).not.toContain('piégée');
  });

  it('refuses the preparation and the GM actions to a player', async () => {
    const repositories = table();

    await expect(repositories.notes.list(PLAYER_CAMPAIGN)).rejects.toMatchObject({
      problem: { status: 403 },
    });
    await expect(repositories.sessions.startSession(PLAYER_CAMPAIGN)).rejects.toMatchObject({
      problem: { status: 403 },
    });
    await expect(
      repositories.dice.roll({
        expression: '1d20',
        campaignId: PLAYER_CAMPAIGN,
        visibility: 'hidden',
      }),
    ).rejects.toMatchObject({ problem: { status: 400 } });
  });
});

describe('sessions, rolls and documents', () => {
  it('keeps a hidden roll of the game master out of the journal of the players', async () => {
    const state = createMockTableState();
    const dice = createMockTableDiceRepository(state);
    const journal = createMockJournalRepository(state);

    const result = await dice.roll({
      expression: '1d20+3',
      campaignId: GM_CAMPAIGN,
      visibility: 'hidden',
    });

    expect(result).toMatchObject({ visibility: 'hidden' });
    const gmPage = await journal.listJournal(GM_CAMPAIGN, { session: 'current' });
    expect(gmPage.items[0]).toMatchObject({ type: 'roll', roll: { id: result.id } });
    const table = state.tables.get(GM_CAMPAIGN);
    if (table === undefined) throw new Error('The table of the GM campaign is missing.');
    const player = { id: MOCK_DEMO_IDS.arwenPlayer, username: 'Lysandre' };
    expect(JSON.stringify(projectJournal(table, player))).not.toContain(result.id);
  });

  it('opens one session at a time and numbers them', async () => {
    const { sessions } = table();

    await expect(sessions.startSession(GM_CAMPAIGN)).rejects.toMatchObject({
      problem: { status: 409 },
    });
    await sessions.endSession(GM_CAMPAIGN);
    await expect(sessions.startSession(GM_CAMPAIGN)).resolves.toMatchObject({
      number: 4,
      endedAt: null,
    });
  });

  it('records a campaign roll in the current session and in the journal', async () => {
    const { dice, journal } = table();

    const result = await dice.roll({ expression: '1d20+5', campaignId: PLAYER_CAMPAIGN });

    expect(result).toMatchObject({ visibility: 'public', sessionId: MOCK_TABLE_IDS.playerSession });
    const page = await journal.listJournal(PLAYER_CAMPAIGN, { session: 'current' });
    expect(page.items[0]).toMatchObject({ type: 'roll', roll: { id: result.id } });
  });

  it('shows a document on the display only once revealed', async () => {
    const { documents, scenes } = table();

    await expect(
      documents.showDocumentOnDisplay(GM_CAMPAIGN, { documentId: MOCK_TABLE_IDS.planDocument }),
    ).rejects.toMatchObject({ problem: { status: 409 } });
    await documents.revealDocument(MOCK_TABLE_IDS.planDocument);
    await documents.showDocumentOnDisplay(GM_CAMPAIGN, { documentId: MOCK_TABLE_IDS.planDocument });

    await expect(scenes.getScene(GM_CAMPAIGN)).resolves.toMatchObject({
      document: { title: 'Plan de la réserve', revealed: true },
    });
    await documents.hideDocument(MOCK_TABLE_IDS.planDocument);
    await expect(scenes.getScene(GM_CAMPAIGN)).resolves.toMatchObject({ document: null });
  });
});

describe('combat', () => {
  it('resolves the attack of a creature from its data, then applies it once validated', async () => {
    const { combats, scenes, journal } = table();

    const proposed = await combats.proposeAction(MOCK_TABLE_IDS.combat, {
      actorCombatantId: MOCK_TABLE_IDS.gorakCombatant,
      source: { kind: 'monsterAction', ref: 'mock-hill-colossus', actionKey: 'club' },
      targetCombatantIds: [MOCK_TABLE_IDS.arwenCombatant],
    });
    if (proposed.view !== 'gm') throw new Error('Expected the GM view of the action.');
    const [target] = proposed.targets;

    expect(proposed).toMatchObject({ status: 'pending', source: { name: 'Gourdin' } });
    expect(target?.hitPointsBefore).toEqual({ current: 24, temporary: 0 });

    await combats.applyAction(MOCK_TABLE_IDS.combat, proposed.id);

    const scene = await scenes.getScene(GM_CAMPAIGN);
    expect(scene.view).toBe('gm');
    const page = await journal.listJournal(GM_CAMPAIGN);
    expect(page.items[0]).toMatchObject({ type: 'action', resolution: { id: proposed.id } });
    await expect(combats.cancelAction(MOCK_TABLE_IDS.combat, proposed.id)).rejects.toMatchObject({
      problem: { status: 409 },
    });
  });

  it('lets the GM force the damage before applying', async () => {
    const { combats } = table();
    const proposed = await combats.proposeAction(MOCK_TABLE_IDS.combat, {
      actorCombatantId: null,
      source: { kind: 'manual' },
      targetCombatantIds: [MOCK_TABLE_IDS.borinCombatant],
      effects: [
        {
          effect: { type: 'free', name: 'Aveuglé par la poussière', trigger: 'none' },
          remainingRounds: 1,
          hiddenFromPlayers: false,
        },
      ],
    });

    const updated = await combats.updatePendingAction(MOCK_TABLE_IDS.combat, proposed.id, {
      targets: [{ combatantId: MOCK_TABLE_IDS.borinCombatant, damage: 5 }],
    });

    expect(updated.targets[0]).toMatchObject({
      overridden: true,
      hitPointsAfter: { current: 19, temporary: 0 },
    });
  });

  it('moves to the next combatant and to the next round after the last one', async () => {
    const { combats } = table();

    await expect(combats.nextTurn(MOCK_TABLE_IDS.combat)).resolves.toMatchObject({
      combat: { round: 3, currentTurn: MOCK_TABLE_IDS.borinCombatant },
    });
    await combats.nextTurn(MOCK_TABLE_IDS.combat);
    await expect(combats.nextTurn(MOCK_TABLE_IDS.combat)).resolves.toMatchObject({
      combat: { round: 4, currentTurn: MOCK_TABLE_IDS.arwenCombatant },
    });
  });

  it('refuses to move to the next turn while an action waits for validation', async () => {
    const { combats } = table();
    await combats.proposeAction(MOCK_TABLE_IDS.combat, {
      actorCombatantId: MOCK_TABLE_IDS.gorakCombatant,
      source: { kind: 'monsterAction', ref: 'mock-hill-colossus', actionKey: 'club' },
      targetCombatantIds: [MOCK_TABLE_IDS.arwenCombatant],
    });

    await expect(combats.nextTurn(MOCK_TABLE_IDS.combat)).rejects.toMatchObject({
      problem: { status: 409, errors: [{ code: 'pending_actions' }] },
    });
  });

  it('poisons on a hit and removes the state when it ends', async () => {
    const state = createMockTableState();
    const combats = createMockCombatRepository(state);
    const gmTable = state.tables.get(GM_CAMPAIGN);
    const gorak = gmTable?.map?.tokens.find(({ id }) => id === MOCK_TABLE_IDS.gorakToken);
    if (gmTable === undefined || gorak?.kind !== 'creature') throw new Error('Gorak is missing.');

    const bite = await combats.proposeAction(MOCK_TABLE_IDS.combat, {
      actorCombatantId: MOCK_TABLE_IDS.ambushCombatant,
      source: { kind: 'monsterAction', ref: 'mock-ash-rat', actionKey: 'bite' },
      targetCombatantIds: [MOCK_TABLE_IDS.gorakCombatant],
      advantage: 'advantage',
    });
    if (bite.view !== 'gm') throw new Error('Expected the GM view of the action.');
    expect(bite.targets[0]?.check).toMatchObject({ hit: true });
    await combats.applyAction(MOCK_TABLE_IDS.combat, bite.id);

    expect(gorak.effects).toContainEqual(
      expect.objectContaining({
        effect: expect.objectContaining({ type: 'condition', condition: 'poisoned' }),
        remainingRounds: 1,
      }),
    );

    await combats.nextTurn(MOCK_TABLE_IDS.combat);
    expect(gorak.effects.some(({ effect }) => effect.type === 'condition')).toBe(false);
  });

  it('rolls the start of turn damage of an effect and writes it on the character sheet', async () => {
    const state = createMockTableState();
    const characters = createMockCharacterRepository();
    state.syncCharacter = (characterId, live) => characters.syncFromTable(characterId, live);
    const combats = createMockCombatRepository(state);
    const burning = await combats.proposeAction(MOCK_TABLE_IDS.combat, {
      actorCombatantId: null,
      source: { kind: 'manual' },
      targetCombatantIds: [MOCK_TABLE_IDS.borinCombatant],
      effects: [
        {
          effect: {
            type: 'free',
            name: 'En feu',
            trigger: 'startOfTurn',
            dice: '1d4',
            damageType: 'fire',
          },
          remainingRounds: 2,
          hiddenFromPlayers: false,
        },
      ],
    });
    await combats.applyAction(MOCK_TABLE_IDS.combat, burning.id);

    const result = await combats.nextTurn(MOCK_TABLE_IDS.combat);
    const [pending] = result.pendingActions;
    expect(result.combat.currentTurn).toBe(MOCK_TABLE_IDS.borinCombatant);
    expect(pending).toMatchObject({
      status: 'pending',
      source: { kind: 'turnEffect', name: 'En feu' },
      targets: [{ combatantId: MOCK_TABLE_IDS.borinCombatant }],
    });
    await expect(combats.nextTurn(MOCK_TABLE_IDS.combat)).rejects.toMatchObject({
      problem: { status: 409 },
    });
    if (pending === undefined) throw new Error('Expected the burning damage.');
    await combats.applyAction(MOCK_TABLE_IDS.combat, pending.id);

    const sheet = await characters.get(MOCK_DEMO_IDS.borin);
    if (sheet.view === 'party') throw new Error('Expected the full sheet of Borin.');
    const after = pending.targets[0]?.hitPointsAfter.current;
    expect(sheet.hitPoints?.current).toBe(after);
    expect(after).toBeLessThan(24);
    expect(sheet.effects).toContainEqual(expect.objectContaining({ remainingRounds: 2 }));

    await combats.nextTurn(MOCK_TABLE_IDS.combat);
    const later = await characters.get(MOCK_DEMO_IDS.borin);
    if (later.view === 'party') throw new Error('Expected the full sheet of Borin.');
    expect(later.effects).toContainEqual(expect.objectContaining({ remainingRounds: 1 }));
  });

  it('refuses a rest to a character of an active combat, until the combat ends', async () => {
    const state = createMockTableState();
    const characters = createMockCharacterRepository();
    characters.setCombatLookup((characterId) => isCharacterInCombat(state, characterId));
    const combats = createMockCombatRepository(state);

    await expect(characters.takeRest(MOCK_DEMO_IDS.borin, { type: 'long' })).rejects.toMatchObject({
      problem: { status: 409, errors: [{ code: 'character_in_combat' }] },
    });
    await combats.endCombat(MOCK_TABLE_IDS.combat);

    await expect(characters.takeRest(MOCK_DEMO_IDS.borin, { type: 'long' })).resolves.toMatchObject(
      { character: { id: MOCK_DEMO_IDS.borin } },
    );
  });

  it('never shows the turn of a hidden creature to the players', async () => {
    const state = createMockTableState();
    const combats = createMockCombatRepository(state);
    const journal = createMockJournalRepository(state);
    await combats.nextTurn(MOCK_TABLE_IDS.combat);
    await combats.nextTurn(MOCK_TABLE_IDS.combat);

    const gm = await journal.listJournal(GM_CAMPAIGN);
    expect(gm.items[0]).toMatchObject({
      type: 'turnStart',
      combatantId: MOCK_TABLE_IDS.ambushCombatant,
    });
    const gmTable = state.tables.get(GM_CAMPAIGN);
    if (gmTable === undefined) throw new Error('The GM table is missing.');
    const party = projectJournal(gmTable, MOCK_TABLE_USER);
    expect(party[0]).toMatchObject({ type: 'turnStart', actorName: 'Borin' });
    expect(JSON.stringify(party)).not.toContain('Rat des cendres');
    expect(partyScene(gmTable).currentTurn).toBeNull();
    expect(partyScene(gmTable).initiative.map((entry) => entry.tokenId)).not.toContain(
      MOCK_TABLE_IDS.ambushToken,
    );
  });
});

describe('preparation records', () => {
  it('creates, updates and removes the notes of the GM', async () => {
    const { notes } = table();

    const note = await notes.create(GM_CAMPAIGN, {
      title: ' Piste ',
      body: 'Le puits.',
      links: [],
    });
    expect(note.title).toBe('Piste');
    await expect(notes.update(note.id, { title: '' })).rejects.toMatchObject({
      problem: { status: 400 },
    });
    await expect(notes.update(note.id, { body: 'Le puits sec.' })).resolves.toMatchObject({
      body: 'Le puits sec.',
    });
    await notes.remove(note.id);
    const page = await notes.list(GM_CAMPAIGN);
    expect(page.items.map(({ id }) => id)).not.toContain(note.id);
  });

  it('links a non-player character to a stat block of the bestiary', async () => {
    const { npcs } = table();

    await expect(
      npcs.create(GM_CAMPAIGN, {
        name: 'Garde',
        description: '',
        statBlockId: 'mock-marsh-bandit',
      }),
    ).resolves.toMatchObject({
      statBlock: { id: 'mock-marsh-bandit', name: 'Brigand des marais' },
    });
  });
});
