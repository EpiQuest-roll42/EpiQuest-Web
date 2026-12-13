import { describe, expect, it } from 'vitest';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { createMockCombatRepository } from '../models/repositories/mockTableRepositories';
import {
  createMockTableState,
  MOCK_TABLE_IDS,
  MOCK_TABLE_USER,
  projectJournal,
} from '../models/repositories/mockTableState';
import {
  gmJournalLines,
  groupJournal,
  JOURNAL_EARLIER,
  JOURNAL_OUT_OF_COMBAT,
  partyJournalLines,
  type JournalKind,
  type JournalLine,
} from '../viewModels/journal';

const NAMES: Record<string, string> = {
  [MOCK_TABLE_IDS.arwenCombatant]: 'Arwen',
  [MOCK_TABLE_IDS.gorakCombatant]: 'Gorak',
  [MOCK_TABLE_IDS.borinCombatant]: 'Borin',
  [MOCK_TABLE_IDS.ambushCombatant]: 'Rat des cendres',
};
const nameOf = (combatantId: string) => NAMES[combatantId] ?? 'Combattant';

function entry(key: string, kind: JournalKind, title = key): JournalLine {
  return {
    key,
    kind,
    text: title,
    title,
    details: [],
    dateTime: '2026-12-10T20:00:00.000Z',
    time: '21:00',
    gmOnly: false,
    undoActionId: null,
  };
}

function gmTable() {
  const state = createMockTableState();
  const table = state.tables.get(MOCK_DEMO_IDS.gameMasterCampaign);
  if (table === undefined) throw new Error('The GM table is missing.');
  return { state, table, combats: createMockCombatRepository(state) };
}

describe('groupJournal', () => {
  it('puts the events under the turn that precedes them, newest first', () => {
    const groups = groupJournal([
      entry('after', 'roll'),
      entry('end', 'combatEnd'),
      entry('hit', 'action'),
      entry('turn-2', 'turn', 'Round 1 · Tour de Borin'),
      entry('turn-1', 'turn', 'Round 1 · Tour de Gorak'),
      entry('start', 'combatStart'),
      entry('before', 'roll'),
    ]);

    expect(groups.map(({ title, lines }) => [title, lines.map(({ key }) => key)])).toEqual([
      [JOURNAL_OUT_OF_COMBAT, ['after']],
      ['Round 1 · Tour de Borin', ['end', 'hit']],
      ['Round 1 · Tour de Gorak', []],
      [JOURNAL_EARLIER, ['start', 'before']],
    ]);
    expect(groups[1]).toMatchObject({ time: '21:00', dateTime: '2026-12-10T20:00:00.000Z' });
    expect(groups[0]).toMatchObject({ time: null, dateTime: null });
  });

  it('gives no group to an empty journal', () => {
    expect(groupJournal([])).toEqual([]);
  });
});

describe('journal lines', () => {
  it('gives the GM a title per action and one detail line per target', () => {
    const { table } = gmTable();

    const [turn, action] = gmJournalLines(table.journal, nameOf);

    expect(turn).toMatchObject({ kind: 'turn', title: 'Round 3 · Tour de Gorak' });
    expect(action).toMatchObject({
      kind: 'action',
      title: 'Arwen · Arc de guerre',
      details: ['Gorak : touché (16 contre CA 11), 9 dégâts perforants, PV 48 → 39'],
    });
  });

  it('separates the dice and the visibility of a roll from its result', () => {
    const { table } = gmTable();

    const roll = gmJournalLines(table.journal, nameOf).find(({ kind }) => kind === 'roll');

    expect(roll).toMatchObject({
      title: 'RolePlayMaster · Test de compétence : 1d20+1 = 6',
      details: ['Dés : [5] + 1', 'jet caché (MJ)'],
      gmOnly: true,
    });
  });

  it('names a start of turn effect and keeps the cancelled actions for the GM', async () => {
    const { table, combats } = gmTable();
    const burning = await combats.proposeAction(MOCK_TABLE_IDS.combat, {
      actorCombatantId: null,
      source: { kind: 'manual' },
      targetCombatantIds: [MOCK_TABLE_IDS.borinCombatant],
      effects: [
        {
          effect: { type: 'free', name: 'En feu', trigger: 'startOfTurn', dice: '1d4' },
          remainingRounds: 2,
          hiddenFromPlayers: false,
        },
      ],
    });
    await combats.applyAction(MOCK_TABLE_IDS.combat, burning.id);
    const { pendingActions } = await combats.nextTurn(MOCK_TABLE_IDS.combat);
    const [fire] = pendingActions;
    if (fire === undefined) throw new Error('Expected the burning damage.');
    await combats.applyAction(MOCK_TABLE_IDS.combat, fire.id);
    const bite = await combats.proposeAction(MOCK_TABLE_IDS.combat, {
      actorCombatantId: MOCK_TABLE_IDS.ambushCombatant,
      source: { kind: 'monsterAction', ref: 'mock-ash-rat', actionKey: 'bite' },
      targetCombatantIds: [MOCK_TABLE_IDS.borinCombatant],
    });
    await combats.cancelAction(MOCK_TABLE_IDS.combat, bite.id);

    const lines = gmJournalLines(table.journal, nameOf);

    expect(lines[0]).toMatchObject({
      kind: 'cancelled',
      title: 'Action annulée : Rat des cendres · Morsure',
      gmOnly: true,
    });
    expect(lines[1]).toMatchObject({ kind: 'turnEffect', title: 'Effet de tour · En feu' });
    expect(lines[1]?.details[0]).toMatch(/^Borin : \d dégâts de force, PV 24 → \d+$/);
    expect(lines[3]).toMatchObject({ kind: 'action', title: 'Le MJ · Effet ajouté par le MJ' });
    expect(lines[3]?.details).toEqual(['Borin : En feu, PV 24 → 24']);
  });

  it('tells the players the result of an action without the exact HP of a creature', async () => {
    const { table, combats } = gmTable();
    const club = await combats.proposeAction(MOCK_TABLE_IDS.combat, {
      actorCombatantId: MOCK_TABLE_IDS.gorakCombatant,
      source: { kind: 'monsterAction', ref: 'mock-hill-colossus', actionKey: 'club' },
      targetCombatantIds: [MOCK_TABLE_IDS.arwenCombatant],
      advantage: 'advantage',
    });
    await combats.applyAction(MOCK_TABLE_IDS.combat, club.id);

    const [action] = partyJournalLines(projectJournal(table, MOCK_TABLE_USER));

    expect(action).toMatchObject({ kind: 'action', title: 'Gorak · Gourdin' });
    expect(action?.details.at(-1)).toMatch(/^Arwen : touché, \d+ dégâts$/);
    expect(JSON.stringify(action)).not.toContain('PV');
  });
});
