import type {
  ActionResolutionGm,
  AttackCheck,
  ActionResolutionParty,
  ActiveEffect,
  Cell,
  CellSet,
  CombatGm,
  CombatantGm,
  DocumentGm,
  DocumentParty,
  GmNote,
  HealthState,
  HitPoints,
  Id,
  InitiativeEntryParty,
  JournalEntryGm,
  JournalEntryParty,
  Location,
  MapGmView,
  MapPartyView,
  Npc,
  PartyResolutionTarget,
  Quest,
  ResolutionTarget,
  RollResult,
  SceneGmView,
  ScenePartyView,
  SaveCheck,
  Session,
  TargetResult,
  TokenGm,
  TokenParty,
  UserPublic,
  VisibleEffect,
  Encounter,
} from '../api/schema';
import { cellSetForCells, decodeCellSet, emptyCellSet } from './mockCellSets';
import { createMockRollResult } from './mockDice';
import {
  MOCK_DEMO_CHARACTER,
  MOCK_DEMO_GAME_MASTER_PARTY,
  MOCK_DEMO_IDS,
  MOCK_DEMO_OTHER_GAME_MASTER,
} from './mockDemoData';
import { MOCK_MONSTERS } from './mockMonsters';
import { MOCK_USER } from './mockUserState';

function tableId(prefix: string, index: number): Id {
  return `00000000-0000-4000-${prefix}-${String(index).padStart(12, '0')}`;
}

export const MOCK_TABLE_IDS = {
  gmMap: tableId('8800', 1),
  arwenToken: tableId('8800', 2),
  borinToken: tableId('8800', 3),
  gorakToken: tableId('8800', 4),
  ambushToken: tableId('8800', 5),
  playerMap: tableId('8800', 11),
  miraToken: tableId('8800', 12),
  bruteToken: tableId('8800', 13),
  wraithToken: tableId('8800', 14),
  combat: tableId('8900', 1),
  arwenCombatant: tableId('8900', 11),
  gorakCombatant: tableId('8900', 12),
  borinCombatant: tableId('8900', 13),
  ambushCombatant: tableId('8900', 14),
  gmSession: tableId('8a00', 3),
  playerSession: tableId('8a00', 102),
  letterDocument: tableId('8b00', 1),
  planDocument: tableId('8b00', 2),
  treasureDocument: tableId('8b00', 101),
  keeperDocument: tableId('8b00', 102),
  firstAction: tableId('9c00', 1),
  wellEncounter: tableId('9f00', 1),
} as const;

export type TargetCheck = Omit<AttackCheck, 'kind'> | Omit<SaveCheck, 'kind'>;

export function targetCheck(target: Pick<ResolutionTarget, 'check'>): TargetCheck | null {
  return target.check as TargetCheck | null;
}

export const MOCK_TABLE_USER: UserPublic = { id: MOCK_USER.id, username: MOCK_USER.username };

export interface MockTableCharacter {
  id: Id;
  name: string;
  owner: UserPublic;
  hitPoints: HitPoints;
  armorClass: number;
  effects: ActiveEffect[];
}

export interface MockCampaignTable {
  campaignId: Id;
  viewerRole: 'gm' | 'player';
  gm: UserPublic;
  characters: Map<Id, MockTableCharacter>;
  map: MapGmView | null;
  maps: MapGmView[];
  combat: CombatGm | null;
  actions: Map<Id, ActionResolutionGm>;
  sessions: Session[];
  journal: JournalEntryGm[];
  rolls: RollResult[];
  documents: DocumentGm[];
  shownDocumentId: Id | null;
  notes: GmNote[];
  npcs: Npc[];
  locations: Location[];
  quests: Quest[];
  encounters: Encounter[];
  partyLevels: number[];
}

export interface MockLiveCharacter {
  hitPoints: HitPoints;
  effects: ActiveEffect[];
}

export interface MockTableState {
  tables: Map<Id, MockCampaignTable>;
  nextId: number;
  syncCharacter?: (characterId: Id, live: MockLiveCharacter) => void;
}

const FICTIONAL_THRESHOLD_XP_PER_LEVEL = [
  { rating: 'easy', xp: 30 },
  { rating: 'medium', xp: 60 },
  { rating: 'hard', xp: 90 },
  { rating: 'deadly', xp: 130 },
] as const;

export function mockEncounterDifficulty(
  creatures: readonly { xp: number; count: number }[],
  partyLevels: readonly number[],
): Encounter['difficulty'] {
  const totalXp = creatures.reduce((total, { xp, count }) => total + xp * count, 0);
  const partyTotal = partyLevels.reduce((total, level) => total + level, 0);
  const thresholds = FICTIONAL_THRESHOLD_XP_PER_LEVEL.map(({ rating, xp }) => ({
    rating,
    xp: xp * partyTotal,
  }));
  const reached = thresholds.filter(({ xp }) => partyTotal > 0 && totalXp >= xp).at(-1);
  return {
    rating: reached?.rating ?? 'trivial',
    totalXp,
    adjustedXp: totalXp,
    thresholds,
    partySize: partyLevels.length,
  };
}

export function nextTableId(state: MockTableState): Id {
  const id = tableId('9e00', state.nextId);
  state.nextId += 1;
  return id;
}

const GRID = { type: 'square', cols: 10, rows: 8, cellSizeMeters: 1.5 } as const;
const PLAYER_GRID = { type: 'square', cols: 8, rows: 8, cellSizeMeters: 1.5 } as const;

function cellsIn(fromCol: number, toCol: number, fromRow: number, toRow: number): Cell[] {
  const cells: Cell[] = [];
  for (let row = fromRow; row <= toRow; row += 1) {
    for (let col = fromCol; col <= toCol; col += 1) {
      cells.push({ col, row });
    }
  }
  return cells;
}

function monsterRef(monsterId: string) {
  const monster = MOCK_MONSTERS.find(({ id }) => id === monsterId);
  if (monster === undefined) {
    throw new Error(`Unknown mock monster ${monsterId}.`);
  }
  return { id: monster.id, name: monster.name };
}

function roll(
  expression: string,
  seed: number,
  options: {
    id: Id;
    campaignId: Id;
    sessionId: Id;
    visibility: RollResult['visibility'];
    roller: UserPublic;
    character?: { id: Id; name: string } | null;
    context?: RollResult['context'];
    createdAt: string;
  },
): RollResult {
  return {
    ...createMockRollResult(expression, {
      id: options.id,
      visibility: options.visibility,
      character: options.character ?? null,
      campaignId: options.campaignId,
      sessionId: options.sessionId,
      context: options.context ?? null,
      seed,
    }),
    roller: options.roller,
    createdAt: options.createdAt,
  };
}

function gameMasterTable(): MockCampaignTable {
  const campaignId = MOCK_DEMO_IDS.gameMasterCampaign;
  const ids = MOCK_TABLE_IDS;
  const [arwen, borin] = MOCK_DEMO_GAME_MASTER_PARTY;
  const visible = cellSetForCells(GRID, cellsIn(0, 7, 0, 7));
  const map: MapGmView = {
    view: 'gm',
    id: ids.gmMap,
    name: 'Galerie effondrée',
    grid: GRID,
    background: null,
    walls: [
      { id: tableId('8800', 21), from: { x: 0, y: 0 }, to: { x: 10, y: 0 } },
      { id: tableId('8800', 22), from: { x: 8, y: 0 }, to: { x: 8, y: 3 } },
    ],
    doors: [
      {
        id: tableId('8800', 31),
        from: { x: 8, y: 3 },
        to: { x: 8, y: 4 },
        state: 'closed',
        secret: true,
      },
    ],
    areas: [
      {
        id: tableId('8800', 41),
        name: 'Galerie principale',
        cells: visible,
        public: true,
      },
      {
        id: tableId('8800', 42),
        name: 'Réserve secrète',
        cells: cellSetForCells(GRID, cellsIn(8, 9, 0, 2)),
        public: false,
      },
    ],
    decor: [
      {
        id: tableId('8800', 51),
        kind: 'lantern',
        cell: { col: 1, row: 1 },
        rotation: 0,
        layer: 'decor',
      },
      { id: tableId('8800', 52), kind: 'trap', cell: { col: 5, row: 6 }, rotation: 0, layer: 'gm' },
    ],
    tokens: [
      {
        kind: 'character',
        id: ids.arwenToken,
        cell: { col: 2, row: 3 },
        layer: 'tokens',
        characterId: MOCK_DEMO_IDS.arwen,
      },
      {
        kind: 'character',
        id: ids.borinToken,
        cell: { col: 2, row: 5 },
        layer: 'tokens',
        characterId: MOCK_DEMO_IDS.borin,
      },
      {
        kind: 'creature',
        id: ids.gorakToken,
        cell: { col: 6, row: 4 },
        layer: 'tokens',
        monster: monsterRef('mock-hill-colossus'),
        displayName: 'Gorak',
        hitPoints: { current: 39, max: 59, temporary: 0 },
        effects: [],
        hidden: false,
      },
      {
        kind: 'creature',
        id: ids.ambushToken,
        cell: { col: 9, row: 1 },
        layer: 'tokens',
        monster: monsterRef('mock-ash-rat'),
        displayName: 'Rat des cendres',
        hitPoints: { current: 7, max: 7, temporary: 0 },
        effects: [],
        hidden: true,
      },
    ],
    fog: {
      visible,
      explored: visible,
      manualReveals: visible,
      manualHides: emptyCellSet(GRID),
    },
    templates: [],
    autoReveal: false,
    revealAll: false,
    geometryVersion: 1,
  };
  const combatant = (
    id: Id,
    tokenId: Id,
    kind: CombatantGm['kind'],
    initiative: number,
    hidden = false,
  ): CombatantGm => ({
    id,
    tokenId,
    kind,
    initiative,
    initiativeRollId: null,
    hidden,
    seenByParty: !hidden,
    concentration: null,
    removed: false,
  });
  const combat: CombatGm = {
    id: ids.combat,
    campaignId,
    mapId: ids.gmMap,
    sessionId: ids.gmSession,
    status: 'active',
    round: 3,
    currentTurn: ids.gorakCombatant,
    combatants: [
      combatant(ids.arwenCombatant, ids.arwenToken, 'character', 18),
      combatant(ids.gorakCombatant, ids.gorakToken, 'creature', 15),
      combatant(ids.borinCombatant, ids.borinToken, 'character', 12),
      combatant(ids.ambushCombatant, ids.ambushToken, 'creature', 9, true),
    ],
  };
  const lysandre = arwen?.owner ?? MOCK_TABLE_USER;
  const brannoc = borin?.owner ?? MOCK_TABLE_USER;
  const arwenRef = { id: MOCK_DEMO_IDS.arwen, name: 'Arwen' };
  const attackRoll = roll('1d20+7', 15, {
    id: tableId('9b00', 1),
    campaignId,
    sessionId: ids.gmSession,
    visibility: 'public',
    roller: lysandre,
    character: arwenRef,
    context: { type: 'attack', ref: null },
    createdAt: '2026-12-02T19:41:00Z',
  });
  const damageRoll = roll('1d8+3', 6, {
    id: tableId('9b00', 2),
    campaignId,
    sessionId: ids.gmSession,
    visibility: 'public',
    roller: lysandre,
    character: arwenRef,
    context: { type: 'damage', ref: null },
    createdAt: '2026-12-02T19:41:00Z',
  });
  const hiddenRoll = roll('1d20+1', 3, {
    id: tableId('9b00', 3),
    campaignId,
    sessionId: ids.gmSession,
    visibility: 'hidden',
    roller: MOCK_TABLE_USER,
    context: { type: 'skill', ref: 'stealth' },
    createdAt: '2026-12-02T19:38:00Z',
  });
  const borinRoll = roll('1d20+5', 9, {
    id: tableId('9b00', 4),
    campaignId,
    sessionId: ids.gmSession,
    visibility: 'private',
    roller: brannoc,
    character: { id: MOCK_DEMO_IDS.borin, name: 'Borin' },
    context: { type: 'skill', ref: 'insight' },
    createdAt: '2026-12-02T19:36:00Z',
  });
  const firstCheck: TargetCheck = { roll: attackRoll, armorClass: 11, hit: true, critical: false };
  const firstAction: ActionResolutionGm = {
    view: 'gm',
    id: ids.firstAction,
    combatId: ids.combat,
    status: 'applied',
    proposedBy: lysandre,
    actor: ids.arwenCombatant,
    source: {
      kind: 'weapon',
      ref: { id: 'mock-warbow', name: 'Arc de guerre' },
      name: 'Arc de guerre',
    },
    cost: [],
    area: null,
    sharedRolls: [],
    targets: [
      {
        combatantId: ids.gorakCombatant,
        included: true,
        check: firstCheck,
        outcomes: [
          {
            type: 'damage',
            rolled: damageRoll.total,
            damageType: 'piercing',
            adjustment: 'none',
            final: damageRoll.total,
          },
        ],
        hitPointsBefore: { current: 39 + damageRoll.total, temporary: 0 },
        hitPointsAfter: { current: 39, temporary: 0 },
        overridden: false,
      },
    ],
    followUps: [],
    createdAt: '2026-12-02T19:41:00Z',
    appliedAt: '2026-12-02T19:42:00Z',
    undoneAt: null,
  };
  const journal: JournalEntryGm[] = [
    {
      type: 'turnStart',
      id: tableId('9a00', 6),
      sessionId: ids.gmSession,
      createdAt: '2026-12-02T19:43:00Z',
      combatId: ids.combat,
      round: 3,
      combatantId: ids.gorakCombatant,
    },
    {
      type: 'action',
      id: tableId('9a00', 5),
      sessionId: ids.gmSession,
      createdAt: '2026-12-02T19:42:00Z',
      resolution: firstAction,
    },
    {
      type: 'turnStart',
      id: tableId('9a00', 4),
      sessionId: ids.gmSession,
      createdAt: '2026-12-02T19:40:00Z',
      combatId: ids.combat,
      round: 3,
      combatantId: ids.arwenCombatant,
    },
    {
      type: 'roll',
      id: tableId('9a00', 3),
      sessionId: ids.gmSession,
      createdAt: hiddenRoll.createdAt,
      roll: hiddenRoll,
    },
    {
      type: 'roll',
      id: tableId('9a00', 2),
      sessionId: ids.gmSession,
      createdAt: borinRoll.createdAt,
      roll: borinRoll,
    },
    {
      type: 'combatStart',
      id: tableId('9a00', 1),
      sessionId: ids.gmSession,
      createdAt: '2026-12-02T19:20:00Z',
      combatId: ids.combat,
      mapId: ids.gmMap,
    },
  ];
  return {
    campaignId,
    viewerRole: 'gm',
    gm: MOCK_TABLE_USER,
    characters: new Map([
      [
        MOCK_DEMO_IDS.arwen,
        {
          id: MOCK_DEMO_IDS.arwen,
          name: 'Arwen',
          owner: lysandre,
          hitPoints: { current: 24, max: 25, temporary: 0 },
          armorClass: 14,
          effects: [],
        },
      ],
      [
        MOCK_DEMO_IDS.borin,
        {
          id: MOCK_DEMO_IDS.borin,
          name: 'Borin',
          owner: brannoc,
          hitPoints: { current: 24, max: 24, temporary: 0 },
          armorClass: 15,
          effects: [],
        },
      ],
    ]),
    map,
    maps: [map],
    combat,
    actions: new Map([[firstAction.id, firstAction]]),
    sessions: [
      { id: ids.gmSession, number: 3, startedAt: '2026-12-02T19:00:00Z', endedAt: null },
      {
        id: tableId('8a00', 2),
        number: 2,
        startedAt: '2026-11-25T19:00:00Z',
        endedAt: '2026-11-25T23:10:00Z',
      },
      {
        id: tableId('8a00', 1),
        number: 1,
        startedAt: '2026-11-18T19:00:00Z',
        endedAt: '2026-11-18T22:40:00Z',
      },
    ],
    journal,
    rolls: [attackRoll, damageRoll, hiddenRoll, borinRoll],
    documents: [
      {
        view: 'gm',
        id: ids.letterDocument,
        title: 'Lettre du contremaître',
        kind: 'text',
        body: 'La galerie nord est condamnée. Que personne ne descende avant mon retour.',
        image: null,
        gmNotes: 'Le contremaître ment : il cache la réserve.',
        revealed: true,
        revealedAt: '2026-12-02T19:15:00Z',
      },
      {
        view: 'gm',
        id: ids.planDocument,
        title: 'Plan de la réserve',
        kind: 'text',
        body: 'Trois coffres derrière la paroi est.',
        image: null,
        gmNotes: 'À révéler si un joueur fouille la paroi.',
        revealed: false,
        revealedAt: null,
      },
    ],
    shownDocumentId: ids.letterDocument,
    encounters: [
      {
        id: ids.wellEncounter,
        name: 'Embuscade au puits',
        mapId: ids.gmMap,
        creatures: [
          {
            monster: monsterRef('mock-mist-wolf'),
            count: 2,
            displayName: null,
            hidden: false,
            cells: null,
          },
          {
            monster: monsterRef('mock-marsh-bandit'),
            count: 1,
            displayName: 'Silhouette encapuchonnée',
            hidden: true,
            cells: null,
          },
        ],
        partyLevels: null,
        difficulty: mockEncounterDifficulty(
          [
            { xp: 50, count: 2 },
            { xp: 25, count: 1 },
          ],
          [3, 3],
        ),
        placedAt: null,
      },
    ],
    partyLevels: [3, 3],
    notes: [
      {
        id: tableId('8c00', 1),
        title: 'Séance 3 : la galerie',
        body: 'Gorak garde la galerie. Le rat des cendres attend dans la réserve.',
        links: [{ kind: 'location', id: tableId('8e00', 1) }],
        updatedAt: '2026-12-01T20:00:00Z',
      },
      {
        id: tableId('8c00', 2),
        title: 'Rumeurs du village',
        body: 'Les mineurs parlent d’une lumière bleue au fond du puits.',
        links: [],
        updatedAt: '2026-11-28T20:00:00Z',
      },
    ],
    npcs: [
      {
        id: tableId('8d00', 1),
        name: 'Gorak',
        description: 'Colosse rancunier, payé pour garder la galerie.',
        statBlock: monsterRef('mock-hill-colossus'),
        locationId: tableId('8e00', 1),
        updatedAt: '2026-12-01T20:00:00Z',
      },
      {
        id: tableId('8d00', 2),
        name: 'Maître Odran',
        description: 'Contremaître de la mine, aimable et menteur.',
        statBlock: null,
        locationId: null,
        updatedAt: '2026-11-28T20:00:00Z',
      },
    ],
    locations: [
      {
        id: tableId('8e00', 1),
        name: 'Galerie effondrée',
        description: 'Galerie basse, poussiéreuse, éclairée par une lanterne.',
        mapId: ids.gmMap,
        areaId: tableId('8800', 41),
        updatedAt: '2026-12-01T20:00:00Z',
      },
    ],
    quests: [
      {
        id: tableId('8f00', 1),
        title: 'Retrouver les mineurs disparus',
        description: 'Trois mineurs ne sont pas remontés depuis une semaine.',
        status: 'active',
        objectives: [
          { text: 'Entrer dans la mine', done: true },
          { text: 'Passer la galerie gardée', done: false },
          { text: 'Ouvrir la réserve', done: false },
        ],
        updatedAt: '2026-12-01T20:00:00Z',
      },
    ],
  };
}

function playerTable(): MockCampaignTable {
  const campaignId = MOCK_DEMO_IDS.playerCampaign;
  const ids = MOCK_TABLE_IDS;
  const gm = MOCK_DEMO_OTHER_GAME_MASTER;
  const visible = cellSetForCells(PLAYER_GRID, cellsIn(1, 4, 1, 5));
  const explored = cellSetForCells(PLAYER_GRID, cellsIn(1, 6, 1, 6));
  const mira = { id: MOCK_DEMO_CHARACTER.id, name: MOCK_DEMO_CHARACTER.name };
  const otherPlayer: UserPublic = { id: tableId('8600', 9), username: 'Kaelen' };
  const rolls = [
    roll('1d20+3', 11, {
      id: tableId('9b00', 101),
      campaignId,
      sessionId: ids.playerSession,
      visibility: 'public',
      roller: MOCK_TABLE_USER,
      character: mira,
      context: { type: 'skill', ref: 'perception' },
      createdAt: '2026-12-03T20:12:00Z',
    }),
    roll('1d20+2', 5, {
      id: tableId('9b00', 102),
      campaignId,
      sessionId: ids.playerSession,
      visibility: 'private',
      roller: otherPlayer,
      context: { type: 'skill', ref: 'stealth' },
      createdAt: '2026-12-03T20:10:00Z',
    }),
    roll('1d20+6', 7, {
      id: tableId('9b00', 103),
      campaignId,
      sessionId: ids.playerSession,
      visibility: 'hidden',
      roller: gm,
      context: { type: 'skill', ref: 'stealth' },
      createdAt: '2026-12-03T20:08:00Z',
    }),
    roll('2d6', 2, {
      id: tableId('9b00', 104),
      campaignId,
      sessionId: ids.playerSession,
      visibility: 'public',
      roller: gm,
      context: { type: 'free', ref: null },
      createdAt: '2026-12-03T20:05:00Z',
    }),
  ];
  return {
    campaignId,
    viewerRole: 'player',
    gm,
    characters: new Map([
      [
        MOCK_DEMO_CHARACTER.id,
        {
          id: MOCK_DEMO_CHARACTER.id,
          name: MOCK_DEMO_CHARACTER.name,
          owner: MOCK_TABLE_USER,
          hitPoints: { current: 21, max: 28, temporary: 0 },
          armorClass: 18,
          effects: [
            {
              id: tableId('9d00', 1),
              effect: { type: 'free', name: 'Bénédiction du phare', trigger: 'none' },
              source: null,
              remainingRounds: 8,
              hiddenFromPlayers: false,
            },
          ],
        },
      ],
    ]),
    map: {
      view: 'gm',
      id: ids.playerMap,
      name: 'Le vieux phare',
      grid: PLAYER_GRID,
      background: null,
      walls: [{ id: tableId('8800', 61), from: { x: 1, y: 1 }, to: { x: 5, y: 1 } }],
      doors: [
        {
          id: tableId('8800', 62),
          from: { x: 3, y: 1 },
          to: { x: 4, y: 1 },
          state: 'closed',
          secret: false,
        },
        {
          id: tableId('8800', 63),
          from: { x: 6, y: 6 },
          to: { x: 6, y: 7 },
          state: 'closed',
          secret: true,
        },
      ],
      areas: [
        { id: tableId('8800', 64), name: 'Salle de veille', cells: visible, public: true },
        {
          id: tableId('8800', 65),
          name: 'Crypte du gardien',
          cells: cellSetForCells(PLAYER_GRID, cellsIn(6, 7, 6, 7)),
          public: false,
        },
      ],
      decor: [
        {
          id: tableId('8800', 66),
          kind: 'lantern',
          cell: { col: 3, row: 3 },
          rotation: 0,
          layer: 'decor',
        },
        {
          id: tableId('8800', 67),
          kind: 'trap',
          cell: { col: 4, row: 5 },
          rotation: 0,
          layer: 'gm',
        },
      ],
      tokens: [
        {
          kind: 'character',
          id: ids.miraToken,
          cell: { col: 2, row: 3 },
          layer: 'tokens',
          characterId: MOCK_DEMO_CHARACTER.id,
        },
        {
          kind: 'creature',
          id: ids.bruteToken,
          cell: { col: 4, row: 4 },
          layer: 'tokens',
          monster: monsterRef('mock-marsh-bandit'),
          displayName: 'Brute des brumes',
          hitPoints: { current: 6, max: 11, temporary: 0 },
          effects: [
            {
              id: tableId('9d00', 2),
              effect: { type: 'free', name: 'Marqué par la lanterne', trigger: 'none' },
              source: null,
              remainingRounds: null,
              hiddenFromPlayers: true,
            },
          ],
          hidden: false,
        },
        {
          kind: 'creature',
          id: ids.wraithToken,
          cell: { col: 3, row: 4 },
          layer: 'tokens',
          monster: monsterRef('mock-lighthouse-wraith'),
          displayName: 'Spectre du phare',
          hitPoints: { current: 22, max: 22, temporary: 0 },
          effects: [],
          hidden: true,
        },
      ],
      fog: {
        visible,
        explored,
        manualReveals: visible,
        manualHides: emptyCellSet(PLAYER_GRID),
      },
      templates: [],
      autoReveal: false,
      revealAll: false,
      geometryVersion: 1,
    },
    maps: [],
    combat: null,
    actions: new Map(),
    sessions: [
      { id: ids.playerSession, number: 2, startedAt: '2026-12-03T19:30:00Z', endedAt: null },
      {
        id: tableId('8a00', 101),
        number: 1,
        startedAt: '2026-11-26T19:30:00Z',
        endedAt: '2026-11-26T23:00:00Z',
      },
    ],
    journal: rolls.map((entry, index) => ({
      type: 'roll',
      id: tableId('9a00', 101 + index),
      sessionId: ids.playerSession,
      createdAt: entry.createdAt,
      roll: entry,
    })),
    rolls,
    documents: [
      {
        view: 'gm',
        id: ids.treasureDocument,
        title: 'Carte au trésor déchirée',
        kind: 'text',
        body: 'Sous la troisième marche, là où la lumière ne tourne plus.',
        image: null,
        gmNotes: 'La marche est piégée.',
        revealed: true,
        revealedAt: '2026-12-03T19:50:00Z',
      },
      {
        view: 'gm',
        id: ids.keeperDocument,
        title: 'Journal du gardien',
        kind: 'text',
        body: 'Le spectre est mon frère.',
        image: null,
        gmNotes: 'Révélation de fin de campagne.',
        revealed: false,
        revealedAt: null,
      },
    ],
    shownDocumentId: ids.treasureDocument,
    encounters: [],
    partyLevels: [],
    notes: [],
    npcs: [],
    locations: [],
    quests: [],
  };
}

function emptyPlayerTable(campaignId: Id): MockCampaignTable {
  return {
    campaignId,
    viewerRole: 'player',
    gm: MOCK_DEMO_OTHER_GAME_MASTER,
    characters: new Map(),
    map: null,
    maps: [],
    combat: null,
    actions: new Map(),
    sessions: [],
    journal: [],
    rolls: [],
    documents: [],
    shownDocumentId: null,
    encounters: [],
    partyLevels: [],
    notes: [],
    npcs: [],
    locations: [],
    quests: [],
  };
}

export function createMockTableState(): MockTableState {
  const tables = [
    gameMasterTable(),
    playerTable(),
    emptyPlayerTable(MOCK_DEMO_IDS.soloPlayerCampaign),
    emptyPlayerTable(MOCK_DEMO_IDS.longNamesPlayerCampaign),
  ];
  return { tables: new Map(tables.map((table) => [table.campaignId, table])), nextId: 1 };
}

export function openSession(table: MockCampaignTable): Session | null {
  return table.sessions.find(({ endedAt }) => endedAt === null) ?? null;
}

function hasCell(grid: { cols: number }, cells: CellSet, cell: Cell): boolean {
  const bytes = decodeCellSet(cells);
  const index = cell.row * grid.cols + cell.col;
  return ((bytes[Math.floor(index / 8)] ?? 0) & (1 << (7 - (index % 8)))) !== 0;
}

export function healthState(hitPoints: Pick<HitPoints, 'current' | 'max'>): HealthState {
  if (hitPoints.current <= 0) {
    return 'down';
  }
  return hitPoints.current < hitPoints.max ? 'wounded' : 'unharmed';
}

export function visibleEffects(effects: readonly ActiveEffect[]): VisibleEffect[] {
  return effects
    .filter(({ hiddenFromPlayers }) => !hiddenFromPlayers)
    .map(({ effect }) =>
      effect.type === 'condition'
        ? { name: effect.condition, condition: { id: effect.condition, name: effect.condition } }
        : { name: effect.type === 'free' ? effect.name : effect.type, condition: null },
    );
}

export function tokenName(table: MockCampaignTable, token: TokenGm): string {
  return token.kind === 'creature'
    ? token.displayName
    : (table.characters.get(token.characterId)?.name ?? 'Personnage');
}

export function findToken(table: MockCampaignTable, tokenId: Id): TokenGm | null {
  return table.map?.tokens.find(({ id }) => id === tokenId) ?? null;
}

export function combatantToken(table: MockCampaignTable, combatantId: Id): TokenGm | null {
  const combatant = table.combat?.combatants.find(({ id }) => id === combatantId);
  return combatant === undefined ? null : findToken(table, combatant.tokenId);
}

export function isCharacterInCombat(state: MockTableState, characterId: Id): boolean {
  return [...state.tables.values()].some(
    (table) =>
      table.combat?.status === 'active' &&
      table.combat.combatants.some((combatant) => {
        const token = combatant.removed ? null : combatantToken(table, combatant.id);
        return token?.kind === 'character' && token.characterId === characterId;
      }),
  );
}

function isSeenByParty(table: MockCampaignTable, combatantId: Id): boolean {
  const combatant = table.combat?.combatants.find(({ id }) => id === combatantId);
  return combatant !== undefined && (!combatant.hidden || combatant.seenByParty);
}

export function isTokenVisibleToParty(map: MapGmView, token: TokenGm): boolean {
  if (token.layer === 'gm') {
    return false;
  }
  if (token.kind === 'character') {
    return true;
  }
  return !token.hidden && hasCell(map.grid, map.fog.visible, token.cell);
}

function projectToken(table: MockCampaignTable, token: TokenGm): TokenParty {
  if (token.kind === 'character') {
    const character = table.characters.get(token.characterId);
    return {
      kind: 'character',
      id: token.id,
      cell: token.cell,
      characterId: token.characterId,
      name: character?.name ?? 'Personnage',
      hitPoints: character?.hitPoints ?? { current: 0, max: 0, temporary: 0 },
      conditions: visibleEffects(character?.effects ?? []),
    };
  }
  return {
    kind: 'creature',
    id: token.id,
    cell: token.cell,
    displayName: token.displayName,
    healthState: healthState(token.hitPoints),
    conditions: visibleEffects(token.effects),
  };
}

export function projectMap(table: MockCampaignTable, map: MapGmView): MapPartyView {
  return {
    view: 'party',
    id: map.id,
    name: map.name,
    grid: map.grid,
    background: null,
    walls: map.walls.map(({ from, to }) => ({ from, to })),
    doors: map.doors
      .filter((door) => !door.secret || door.state === 'open')
      .map(({ from, to, state }) => ({ from, to, state })),
    areas: map.areas
      .filter((area) => area.public)
      .map(({ id, name, cells }) => ({ id, name, cells })),
    decor: map.decor
      .filter(({ layer }) => layer === 'decor')
      .map(({ kind, cell, rotation }) => ({ kind, cell, rotation })),
    tokens: map.tokens
      .filter((token) => isTokenVisibleToParty(map, token))
      .map((token) => projectToken(table, token)),
    fog: { visible: map.fog.visible, explored: map.fog.explored },
    templates: map.templates
      .filter((template) => template.public)
      .map(({ area, label }) => ({ area, label })),
  };
}

function projectDocument(document: DocumentGm): DocumentParty | null {
  if (!document.revealed || document.revealedAt === null) {
    return null;
  }
  return {
    view: 'party',
    id: document.id,
    title: document.title,
    kind: document.kind,
    body: document.body,
    image: null,
    revealedAt: document.revealedAt,
  };
}

export function projectDocuments(documents: readonly DocumentGm[]): DocumentParty[] {
  return documents.flatMap((document) => {
    const projected = projectDocument(document);
    return projected === null ? [] : [projected];
  });
}

export function gmScene(table: MockCampaignTable): SceneGmView {
  const combat = table.combat?.status === 'active' ? table.combat : null;
  const current = combat?.combatants.find(({ id }) => id === combat.currentTurn);
  return {
    view: 'gm',
    activeMap: table.map,
    round: combat?.round ?? null,
    initiative: (combat?.combatants ?? [])
      .filter(({ removed }) => !removed)
      .map(({ tokenId, initiative, hidden }) => ({ tokenId, score: initiative, hidden })),
    currentTurn: current?.tokenId ?? null,
    document: table.documents.find(({ id }) => id === table.shownDocumentId) ?? null,
  };
}

export function partyScene(table: MockCampaignTable): ScenePartyView {
  const combat = table.combat?.status === 'active' ? table.combat : null;
  const initiative: InitiativeEntryParty[] = (combat?.combatants ?? [])
    .filter((combatant) => !combatant.removed && isSeenByParty(table, combatant.id))
    .flatMap((combatant): InitiativeEntryParty[] => {
      const token = findToken(table, combatant.tokenId);
      if (token === null) {
        return [];
      }
      if (token.kind === 'character') {
        const character = table.characters.get(token.characterId);
        return [
          {
            kind: 'character',
            tokenId: token.id,
            characterId: token.characterId,
            name: character?.name ?? 'Personnage',
            hitPoints: character?.hitPoints ?? { current: 0, max: 0, temporary: 0 },
          },
        ];
      }
      return [
        {
          kind: 'creature',
          tokenId: token.id,
          displayName: token.displayName,
          healthState: healthState(token.hitPoints),
        },
      ];
    });
  const current = combat?.combatants.find(({ id }) => id === combat.currentTurn);
  const shown = table.documents.find(({ id }) => id === table.shownDocumentId);
  return {
    view: 'party',
    activeMap: table.map === null ? null : projectMap(table, table.map),
    round: combat?.round ?? null,
    initiative,
    currentTurn:
      current === undefined || !isSeenByParty(table, current.id) ? null : current.tokenId,
    document: shown === undefined ? null : projectDocument(shown),
  };
}

export function isRollVisibleTo(
  rollResult: RollResult,
  viewer: UserPublic,
  isGm: boolean,
): boolean {
  if (isGm) {
    return true;
  }
  return (
    rollResult.visibility === 'public' ||
    (rollResult.visibility === 'private' && rollResult.roller.id === viewer.id)
  );
}

export function targetResult(target: ResolutionTarget): TargetResult {
  const check = targetCheck(target);
  if (check === null) {
    return 'none';
  }
  if ('hit' in check) {
    return check.hit ? 'hit' : 'miss';
  }
  return check.success ? 'saved' : 'failed';
}

function projectResolution(
  table: MockCampaignTable,
  resolution: ActionResolutionGm,
  status: 'applied' | 'undone',
): ActionResolutionParty | null {
  if (resolution.actor !== null && !isSeenByParty(table, resolution.actor)) {
    return null;
  }
  const actor = resolution.actor === null ? null : combatantToken(table, resolution.actor);
  const targets = resolution.targets
    .filter((target) => target.included && isSeenByParty(table, target.combatantId))
    .flatMap((target): PartyResolutionTarget[] => {
      const token = combatantToken(table, target.combatantId);
      if (token === null) {
        return [];
      }
      const effectsApplied = visibleEffects(
        target.outcomes.flatMap((outcome) => (outcome.type === 'effect' ? [outcome.effect] : [])),
      );
      if (token.kind === 'creature') {
        return [
          {
            kind: 'creature',
            name: token.displayName,
            result: targetResult(target),
            healthState: healthState({
              current: target.hitPointsAfter.current,
              max: token.hitPoints.max,
            }),
            effectsApplied,
          },
        ];
      }
      return [
        {
          kind: 'character',
          name: tokenName(table, token),
          result: targetResult(target),
          damageTaken: target.outcomes.reduce(
            (total, outcome) => total + (outcome.type === 'damage' ? outcome.final : 0),
            0,
          ),
          effectsApplied,
        },
      ];
    });
  return {
    view: 'party',
    id: resolution.id,
    status,
    actorName: actor === null ? 'Le MJ' : tokenName(table, actor),
    sourceName: resolution.source.name,
    damageRolls: resolution.sharedRolls,
    targets,
  };
}

export function projectJournal(table: MockCampaignTable, viewer: UserPublic): JournalEntryParty[] {
  return table.journal.flatMap((entry): JournalEntryParty[] => {
    const base = { id: entry.id, sessionId: entry.sessionId, createdAt: entry.createdAt };
    switch (entry.type) {
      case 'roll':
        return isRollVisibleTo(entry.roll, viewer, false)
          ? [{ ...base, type: 'roll', roll: entry.roll }]
          : [];
      case 'turnStart': {
        if (!isSeenByParty(table, entry.combatantId)) {
          return [];
        }
        const token = combatantToken(table, entry.combatantId);
        return [
          {
            ...base,
            type: 'turnStart',
            round: entry.round,
            actorName: token === null ? 'Inconnu' : tokenName(table, token),
          },
        ];
      }
      case 'combatStart':
        return [{ ...base, type: 'combatStart' }];
      case 'combatEnd':
        return [{ ...base, type: 'combatEnd' }];
      case 'action':
      case 'actionUndone': {
        const resolution = projectResolution(
          table,
          entry.resolution,
          entry.type === 'action' ? 'applied' : 'undone',
        );
        return resolution === null ? [] : [{ ...base, type: entry.type, resolution }];
      }
      case 'tokenMoved':
        return entry.hidden || entry.mapId !== table.map?.id
          ? []
          : [
              {
                ...base,
                type: 'tokenMoved',
                tokenName: entry.tokenName,
                from: entry.from,
                to: entry.to,
              },
            ];
      case 'doorChanged':
        return entry.mapId !== table.map?.id || (entry.secret && entry.state === 'closed')
          ? []
          : [{ ...base, type: 'doorChanged', from: entry.from, to: entry.to, state: entry.state }];
      case 'actionCancelled':
      case 'manualCorrection':
        return [];
    }
  });
}
