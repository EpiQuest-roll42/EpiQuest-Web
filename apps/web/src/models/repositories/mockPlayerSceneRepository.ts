import type { MapPartyView, ScenePartyView } from '../api/schema';
import type { PlayerSceneRepository } from './PlayerSceneRepository';
import { MOCK_DEMO_CHARACTER, MOCK_DEMO_IDS } from './mockDemoData';
import { clone, mockApiError } from './mockApi';
import { cellSetForCells } from './mockCellSets';
import { partyScene, type MockTableState } from './mockTableState';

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
      cells: cellSetForCells(DEMO_GRID, VISIBLE_CELLS),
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
    visible: cellSetForCells(DEMO_GRID, VISIBLE_CELLS),
    explored: cellSetForCells(DEMO_GRID, EXPLORED_CELLS),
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

export function createMockPlayerSceneRepository(state?: MockTableState): PlayerSceneRepository {
  return {
    async getScene(campaignId) {
      if (state === undefined) {
        return clone(DEMO_PLAYER_SCENE);
      }
      const table = state.tables.get(campaignId);
      if (table === undefined) {
        throw mockApiError(
          404,
          'The requested campaign was not found.',
          `/campaigns/${campaignId}/scene`,
        );
      }
      return clone(partyScene(table));
    },
  };
}
