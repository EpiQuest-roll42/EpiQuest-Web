import type { MapPartyView, ScenePartyView } from '../api/schema';
import type { PlayerSceneRepository } from './PlayerSceneRepository';
import { MOCK_DEMO_CHARACTER, MOCK_DEMO_IDS } from './mockDemoData';

const DEMO_GRID: MapPartyView['grid'] = {
  type: 'square',
  cols: 8,
  rows: 8,
  cellSizeMeters: 1.5,
};

const VISIBLE_CELLS = [
  { col: 2, row: 2 },
  { col: 3, row: 2 },
  { col: 2, row: 3 },
  { col: 3, row: 3 },
];

const EXPLORED_CELLS = [...VISIBLE_CELLS, { col: 4, row: 3 }, { col: 4, row: 4 }];

function cellSetForCells(
  cells: Array<{ col: number; row: number }>,
): MapPartyView['fog']['visible'] {
  const bytes = new Uint8Array(Math.ceil((DEMO_GRID.cols * DEMO_GRID.rows) / 8));
  for (const cell of cells) {
    const index = cell.row * DEMO_GRID.cols + cell.col;
    const byteIndex = Math.floor(index / 8);
    bytes[byteIndex] = (bytes[byteIndex] ?? 0) | (1 << (7 - (index % 8)));
  }
  return {
    encoding: 'bitset',
    data: btoa(String.fromCharCode(...bytes)),
  };
}

const DEMO_PARTY_MAP: MapPartyView = {
  view: 'party',
  id: MOCK_DEMO_IDS.map,
  name: 'Le vieux phare',
  grid: DEMO_GRID,
  background: null,
  walls: [{ from: { x: 2, y: 2 }, to: { x: 4, y: 2 } }],
  doors: [{ from: { x: 3, y: 2 }, to: { x: 4, y: 2 }, state: 'closed' }],
  areas: [
    {
      id: MOCK_DEMO_IDS.area,
      name: 'Salle de veille',
      cells: cellSetForCells(VISIBLE_CELLS),
    },
  ],
  decor: [{ kind: 'lantern', cell: { col: 3, row: 3 }, rotation: 0 }],
  tokens: [
    {
      kind: 'character',
      id: MOCK_DEMO_IDS.characterToken,
      cell: { col: 2, row: 3 },
      characterId: MOCK_DEMO_CHARACTER.id,
      name: MOCK_DEMO_CHARACTER.name,
      hitPoints: { current: 8, max: 10, temporary: 0 },
      conditions: [],
    },
    {
      kind: 'creature',
      id: MOCK_DEMO_IDS.creatureToken,
      cell: { col: 3, row: 3 },
      displayName: 'Brute des brumes',
      healthState: 'wounded',
      conditions: [],
    },
  ],
  fog: {
    visible: cellSetForCells(VISIBLE_CELLS),
    explored: cellSetForCells(EXPLORED_CELLS),
  },
  templates: [],
};

const DEMO_PLAYER_SCENE: ScenePartyView = {
  view: 'party',
  activeMap: DEMO_PARTY_MAP,
  round: 2,
  initiative: [
    {
      kind: 'character',
      tokenId: MOCK_DEMO_IDS.characterToken,
      characterId: MOCK_DEMO_CHARACTER.id,
      name: MOCK_DEMO_CHARACTER.name,
      hitPoints: { current: 8, max: 10, temporary: 0 },
    },
    {
      kind: 'creature',
      tokenId: MOCK_DEMO_IDS.creatureToken,
      displayName: 'Brute des brumes',
      healthState: 'wounded',
    },
  ],
  currentTurn: MOCK_DEMO_IDS.characterToken,
  document: null,
};

export function createMockPlayerSceneRepository(): PlayerSceneRepository {
  return {
    async getScene() {
      return structuredClone(DEMO_PLAYER_SCENE);
    },
  };
}
