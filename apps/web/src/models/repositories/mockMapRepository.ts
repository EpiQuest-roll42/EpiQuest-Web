import type {
  ActiveEffect,
  AddEffectInput,
  CreateMapInput,
  CreateMapTemplateInput,
  CreateMapTokenInput,
  DoorGm,
  FogGm,
  FogUpdateInput,
  HitPointsAdjustmentInput,
  Id,
  MapGeometryInput,
  MapGmView,
  MapSummary,
  MapSummaryPage,
  MapTemplateGm,
  MapView,
  ParameterCampaignId,
  ParameterCursor,
  ParameterLimit,
  ParameterMapId,
  ParameterTokenId,
  TokenGm,
  UpdateDoorInput,
  UpdateMapInput,
  UpdateMapTemplateInput,
  UpdateMapTokenInput,
} from '../api/schema';
import type { ApiError } from './ApiError';
import { clone, mockApiError, paginate } from './mockApi';
import {
  cellSetForCells,
  emptyCellSet,
  fullCellSet,
  mergeCellSets,
  subtractCellSets,
} from './mockCellSets';
import type { MapRepository } from './MapRepository';
import { createMockRollResult } from './mockDice';
import { MOCK_DEMO_CHARACTER, MOCK_DEMO_IDS, MOCK_DEMO_UPDATED_AT } from './mockDemoData';

interface StoredMap {
  campaignId: Id;
  active: boolean;
  updatedAt: string;
  view: MapGmView;
}

interface MockMapState {
  maps: Map<Id, StoredMap>;
  nextId: number;
}

const MOCK_WEBP_TILE = Uint8Array.from(
  atob('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'),
  (character) => character.charCodeAt(0),
);

function createId(state: MockMapState): Id {
  const id = `00000000-0000-4000-8000-${String(state.nextId).padStart(12, '0')}`;
  state.nextId += 1;
  return id;
}

function getMap(state: MockMapState, mapId: string): StoredMap {
  const map = state.maps.get(mapId);
  if (map === undefined) {
    throw mockApiError(404, 'The requested map was not found.', `/maps/${mapId}`);
  }
  return map;
}

function refreshVisibleFog(view: MapGmView): void {
  view.fog.visible = view.revealAll
    ? fullCellSet(view.grid)
    : subtractCellSets(view.grid, view.fog.manualReveals, view.fog.manualHides);
  view.fog.explored = mergeCellSets(view.grid, view.fog.explored, view.fog.visible);
}

function toSummary(map: StoredMap): MapSummary {
  return {
    id: map.view.id,
    name: map.view.name,
    grid: map.view.grid,
    active: map.active,
    updatedAt: map.updatedAt,
  };
}

function createNotFound(instance: string, detail: string): ApiError {
  return mockApiError(404, detail, instance);
}

function createConflict(instance: string, detail: string, code: string): ApiError {
  return mockApiError(409, detail, instance, [{ field: 'map', code }]);
}

function createMockMapState(): MockMapState {
  const grid: MapGmView['grid'] = {
    type: 'square',
    cols: 8,
    rows: 8,
    cellSizeMeters: 1.5,
  };
  const exploredCells = cellSetForCells(grid, [
    { col: 2, row: 2 },
    { col: 3, row: 2 },
    { col: 2, row: 3 },
    { col: 3, row: 3 },
  ]);
  const areaCells = clone(exploredCells);
  const view: MapGmView = {
    view: 'gm',
    id: MOCK_DEMO_IDS.map,
    name: 'Le vieux phare',
    grid,
    background: null,
    walls: [
      {
        id: MOCK_DEMO_IDS.wall,
        from: { x: 1, y: 1 },
        to: { x: 6, y: 1 },
      },
    ],
    doors: [
      {
        id: MOCK_DEMO_IDS.door,
        from: { x: 3, y: 1 },
        to: { x: 4, y: 1 },
        state: 'closed',
        secret: false,
      },
    ],
    areas: [
      {
        id: MOCK_DEMO_IDS.area,
        name: 'Salle de veille',
        cells: areaCells,
        public: true,
      },
    ],
    decor: [
      {
        id: MOCK_DEMO_IDS.decor,
        kind: 'lantern',
        cell: { col: 3, row: 3 },
        rotation: 0,
        layer: 'decor',
      },
    ],
    tokens: [
      {
        kind: 'character',
        id: MOCK_DEMO_IDS.characterToken,
        cell: { col: 2, row: 3 },
        layer: 'tokens',
        characterId: MOCK_DEMO_CHARACTER.id,
      },
      {
        kind: 'creature',
        id: MOCK_DEMO_IDS.creatureToken,
        cell: { col: 5, row: 3 },
        layer: 'tokens',
        monster: { id: 'mock-brute', name: 'Brute des brumes' },
        displayName: 'Brute des brumes',
        hitPoints: { current: 12, max: 12, temporary: 0 },
        effects: [],
        hidden: false,
      },
    ],
    fog: {
      visible: clone(exploredCells),
      explored: clone(exploredCells),
      manualReveals: clone(exploredCells),
      manualHides: emptyCellSet(grid),
    },
    templates: [
      {
        id: MOCK_DEMO_IDS.template,
        area: {
          shape: 'sphere',
          sizeMeters: 3,
          origin: { x: 3, y: 3 },
        },
        label: 'Lanterne',
        public: true,
        affectedCells: clone(areaCells),
      },
    ],
    autoReveal: false,
    revealAll: false,
    geometryVersion: 1,
  };
  const demoMap: StoredMap = {
    campaignId: MOCK_DEMO_IDS.playerCampaign,
    active: true,
    updatedAt: MOCK_DEMO_UPDATED_AT,
    view,
  };

  return {
    maps: new Map([[view.id, demoMap]]),
    nextId: 39,
  };
}

export function createMockMapRepository(): MapRepository {
  const state = createMockMapState();

  return {
    async listMaps(
      campaignId: ParameterCampaignId,
      params?: {
        cursor?: ParameterCursor;
        limit?: ParameterLimit;
      },
    ): Promise<MapSummaryPage> {
      const maps = [...state.maps.values()]
        .filter((map) => map.campaignId === campaignId)
        .map(toSummary);
      return paginate(maps, params, `/campaigns/${campaignId}/maps`);
    },

    async createMap(campaignId: ParameterCampaignId, input: CreateMapInput): Promise<MapGmView> {
      const id = createId(state);
      const now = new Date().toISOString();
      const map: MapGmView = {
        view: 'gm',
        id,
        name: input.name,
        grid: { ...input.grid, cellSizeMeters: 1.5 },
        background: null,
        walls: [],
        doors: [],
        areas: [],
        decor: [],
        tokens: [],
        fog: {
          visible: emptyCellSet(input.grid),
          explored: emptyCellSet(input.grid),
          manualReveals: emptyCellSet(input.grid),
          manualHides: emptyCellSet(input.grid),
        },
        templates: [],
        autoReveal: false,
        revealAll: false,
        geometryVersion: 1,
      };
      state.maps.set(id, { campaignId, active: false, updatedAt: now, view: map });
      return clone(map);
    },

    async getMap(mapId: ParameterMapId): Promise<MapView> {
      return clone(getMap(state, mapId).view);
    },

    async updateMap(mapId: ParameterMapId, input: UpdateMapInput): Promise<MapGmView> {
      const map = getMap(state, mapId);
      if (input.name !== undefined) map.view.name = input.name;
      if (input.autoReveal !== undefined) map.view.autoReveal = input.autoReveal;
      if (input.revealAll !== undefined) map.view.revealAll = input.revealAll;
      refreshVisibleFog(map.view);
      map.updatedAt = new Date().toISOString();
      return clone(map.view);
    },

    async deleteMap(mapId: ParameterMapId): Promise<void> {
      getMap(state, mapId);
      state.maps.delete(mapId);
    },

    async uploadMapBackground(mapId: ParameterMapId, file: Blob): Promise<MapGmView> {
      const map = getMap(state, mapId);
      if (file.size > 10 * 1024 * 1024) {
        throw mockApiError(
          413,
          'The map background exceeds the 10 MB limit.',
          `/maps/${mapId}/background`,
        );
      }
      map.view.background = {
        tileSize: 512,
        cellPixels: 64,
        tilesX: Math.ceil(map.view.grid.cols / 8),
        tilesY: Math.ceil(map.view.grid.rows / 8),
      };
      map.updatedAt = new Date().toISOString();
      return clone(map.view);
    },

    async getMapTile(mapId: ParameterMapId, x, y, params): Promise<Blob> {
      const map = getMap(state, mapId);
      if (params?.mask !== undefined && params.mask.length > 64) {
        throw mockApiError(
          400,
          'The tile mask cannot exceed 64 characters.',
          `/maps/${mapId}/tiles/${x}/${y}`,
        );
      }
      if (
        map.view.background === null ||
        x < 0 ||
        y < 0 ||
        x >= map.view.background.tilesX ||
        y >= map.view.background.tilesY
      ) {
        throw createNotFound(
          `/maps/${mapId}/tiles/${x}/${y}`,
          'The requested map tile was not found.',
        );
      }
      return new Blob([MOCK_WEBP_TILE], { type: 'image/webp' });
    },

    async replaceMapGeometry(
      mapId: ParameterMapId,
      input: MapGeometryInput,
      ifMatch: string,
    ): Promise<MapGmView> {
      const map = getMap(state, mapId);
      const providedVersion = ifMatch.replace(/^"|"$/g, '');
      if (providedVersion.length === 0) {
        throw mockApiError(428, 'An If-Match header is required.', `/maps/${mapId}/geometry`);
      }
      if (providedVersion !== String(map.view.geometryVersion)) {
        throw mockApiError(412, 'The map geometry has changed.', `/maps/${mapId}/geometry`);
      }

      map.view.walls = input.walls.map((wall) => ({
        id: wall.id ?? createId(state),
        from: clone(wall.from),
        to: clone(wall.to),
      }));
      map.view.doors = input.doors.map((door) => ({
        id: door.id ?? createId(state),
        from: clone(door.from),
        to: clone(door.to),
        state: door.state,
        secret: door.secret,
      }));
      map.view.areas = input.areas.map((area) => ({
        id: area.id ?? createId(state),
        name: area.name,
        cells: clone(area.cells),
        public: area.public,
      }));
      map.view.decor = input.decor.map((decor) => ({
        id: decor.id ?? createId(state),
        kind: decor.kind,
        cell: clone(decor.cell),
        rotation: decor.rotation,
        layer: decor.layer,
      }));
      map.view.geometryVersion += 1;
      map.updatedAt = new Date().toISOString();
      return clone(map.view);
    },

    async updateDoor(mapId: ParameterMapId, doorId: Id, input: UpdateDoorInput): Promise<DoorGm> {
      const map = getMap(state, mapId);
      const door = map.view.doors.find((item) => item.id === doorId);
      if (door === undefined) {
        throw createNotFound(`/maps/${mapId}/doors/${doorId}`, 'The requested door was not found.');
      }
      door.state = input.state;
      map.updatedAt = new Date().toISOString();
      return clone(door);
    },

    async updateFog(mapId: ParameterMapId, input: FogUpdateInput): Promise<FogGm> {
      const map = getMap(state, mapId);
      if (input.action === 'reset') {
        map.view.fog.manualReveals = emptyCellSet(map.view.grid);
        map.view.fog.manualHides = emptyCellSet(map.view.grid);
      } else if (input.action === 'reveal') {
        map.view.fog.manualReveals = mergeCellSets(
          map.view.grid,
          map.view.fog.manualReveals,
          input.cells,
        );
      } else {
        map.view.fog.manualHides = mergeCellSets(
          map.view.grid,
          map.view.fog.manualHides,
          input.cells,
        );
      }
      refreshVisibleFog(map.view);
      map.updatedAt = new Date().toISOString();
      return clone(map.view.fog);
    },

    async createMapTemplate(
      mapId: ParameterMapId,
      input: CreateMapTemplateInput,
    ): Promise<MapTemplateGm> {
      const map = getMap(state, mapId);
      const template: MapTemplateGm = {
        id: createId(state),
        area: clone(input.area),
        label: input.label ?? null,
        public: input.public,
        affectedCells: emptyCellSet(map.view.grid),
      };
      map.view.templates.push(template);
      map.updatedAt = new Date().toISOString();
      return clone(template);
    },

    async updateMapTemplate(
      mapId: ParameterMapId,
      templateId: Id,
      input: UpdateMapTemplateInput,
    ): Promise<MapTemplateGm> {
      const map = getMap(state, mapId);
      const template = map.view.templates.find((item) => item.id === templateId);
      if (template === undefined) {
        throw createNotFound(
          `/maps/${mapId}/templates/${templateId}`,
          'The requested map template was not found.',
        );
      }
      if (input.area !== undefined) template.area = clone(input.area);
      if (input.label !== undefined) template.label = input.label;
      if (input.public !== undefined) template.public = input.public;
      map.updatedAt = new Date().toISOString();
      return clone(template);
    },

    async deleteMapTemplate(mapId: ParameterMapId, templateId: Id): Promise<void> {
      const map = getMap(state, mapId);
      const index = map.view.templates.findIndex((item) => item.id === templateId);
      if (index < 0) {
        throw createNotFound(
          `/maps/${mapId}/templates/${templateId}`,
          'The requested map template was not found.',
        );
      }
      map.view.templates.splice(index, 1);
      map.updatedAt = new Date().toISOString();
    },

    async createMapToken(mapId: ParameterMapId, input: CreateMapTokenInput): Promise<TokenGm> {
      const map = getMap(state, mapId);
      if (
        map.view.tokens.some(
          (token) => token.cell.col === input.cell.col && token.cell.row === input.cell.row,
        )
      ) {
        throw createConflict(
          `/maps/${mapId}/tokens`,
          'The target cell is already occupied.',
          'cell_occupied',
        );
      }

      let token: TokenGm;
      if (input.kind === 'character') {
        if (
          map.view.tokens.some(
            (item) => item.kind === 'character' && item.characterId === input.characterId,
          )
        ) {
          throw createConflict(
            `/maps/${mapId}/tokens`,
            'This character already has a token on the map.',
            'character_already_on_map',
          );
        }
        token = {
          kind: 'character',
          id: createId(state),
          cell: clone(input.cell),
          layer: 'tokens',
          characterId: input.characterId,
        };
      } else {
        token = {
          kind: 'creature',
          id: createId(state),
          cell: clone(input.cell),
          layer: input.layer,
          monster: { id: input.monsterId, name: input.monsterId },
          displayName: input.displayName ?? input.monsterId,
          hitPoints: { current: 6, max: 6, temporary: 0 },
          effects: [],
          hidden: false,
        };
      }
      map.view.tokens.push(token);
      map.updatedAt = new Date().toISOString();
      return clone(token);
    },

    async updateMapToken(
      mapId: ParameterMapId,
      tokenId: ParameterTokenId,
      input: UpdateMapTokenInput,
    ): Promise<TokenGm> {
      const map = getMap(state, mapId);
      const token = map.view.tokens.find((item) => item.id === tokenId);
      if (token === undefined) {
        throw createNotFound(
          `/maps/${mapId}/tokens/${tokenId}`,
          'The requested token was not found.',
        );
      }
      if (
        input.cell !== undefined &&
        map.view.tokens.some(
          (item) =>
            item.id !== tokenId &&
            item.cell.col === input.cell?.col &&
            item.cell.row === input.cell?.row,
        )
      ) {
        throw createConflict(
          `/maps/${mapId}/tokens/${tokenId}`,
          'The target cell is already occupied.',
          'cell_occupied',
        );
      }
      if (input.cell !== undefined) token.cell = clone(input.cell);
      if (token.kind === 'creature') {
        if (input.displayName !== undefined) token.displayName = input.displayName;
        if (input.hidden !== undefined) token.hidden = input.hidden;
        if (input.layer !== undefined) token.layer = input.layer;
      }
      map.updatedAt = new Date().toISOString();
      return clone(token);
    },

    async deleteMapToken(mapId: ParameterMapId, tokenId: ParameterTokenId): Promise<void> {
      const map = getMap(state, mapId);
      const index = map.view.tokens.findIndex((item) => item.id === tokenId);
      if (index < 0) {
        throw createNotFound(
          `/maps/${mapId}/tokens/${tokenId}`,
          'The requested token was not found.',
        );
      }
      map.view.tokens.splice(index, 1);
      map.updatedAt = new Date().toISOString();
    },

    async adjustCreatureHitPoints(
      mapId: ParameterMapId,
      tokenId: ParameterTokenId,
      input: HitPointsAdjustmentInput,
    ): Promise<TokenGm> {
      const map = getMap(state, mapId);
      const token = map.view.tokens.find((item) => item.id === tokenId);
      if (token === undefined) {
        throw createNotFound(
          `/maps/${mapId}/tokens/${tokenId}`,
          'The requested token was not found.',
        );
      }
      if (token.kind !== 'creature') {
        throw createConflict(
          `/maps/${mapId}/tokens/${tokenId}/hit-points`,
          'Hit points can only be adjusted for creature tokens.',
          'not_a_creature',
        );
      }

      const amount =
        input.method === 'amount' ? input.amount : createMockRollResult(input.dice).total;
      if (input.kind === 'damage') {
        const absorbed = Math.min(token.hitPoints.temporary, amount);
        token.hitPoints.temporary -= absorbed;
        token.hitPoints.current = Math.max(0, token.hitPoints.current - (amount - absorbed));
      } else if (input.kind === 'healing') {
        token.hitPoints.current = Math.min(token.hitPoints.max, token.hitPoints.current + amount);
      } else {
        token.hitPoints.temporary = Math.max(token.hitPoints.temporary, amount);
      }
      map.updatedAt = new Date().toISOString();
      return clone(token);
    },

    async addTokenEffect(
      mapId: ParameterMapId,
      tokenId: ParameterTokenId,
      input: AddEffectInput,
    ): Promise<ActiveEffect> {
      const map = getMap(state, mapId);
      const token = map.view.tokens.find((item) => item.id === tokenId);
      if (token === undefined) {
        throw createNotFound(
          `/maps/${mapId}/tokens/${tokenId}`,
          'The requested token was not found.',
        );
      }
      if (token.kind !== 'creature') {
        throw createConflict(
          `/maps/${mapId}/tokens/${tokenId}/effects`,
          'Effects can only be added to creature tokens.',
          'not_a_creature',
        );
      }
      const effect: ActiveEffect = {
        id: createId(state),
        effect: clone(input.effect),
        source: null,
        remainingRounds: input.remainingRounds ?? null,
        hiddenFromPlayers: input.hiddenFromPlayers,
      };
      token.effects.push(effect);
      map.updatedAt = new Date().toISOString();
      return clone(effect);
    },

    async removeTokenEffect(mapId: ParameterMapId, tokenId: ParameterTokenId, effectId: Id) {
      const map = getMap(state, mapId);
      const token = map.view.tokens.find((item) => item.id === tokenId);
      if (token === undefined) {
        throw createNotFound(
          `/maps/${mapId}/tokens/${tokenId}`,
          'The requested token was not found.',
        );
      }
      if (token.kind !== 'creature') {
        throw createNotFound(
          `/maps/${mapId}/tokens/${tokenId}/effects/${effectId}`,
          'The requested token effect was not found.',
        );
      }
      const index = token.effects.findIndex((effect) => effect.id === effectId);
      if (index < 0) {
        throw createNotFound(
          `/maps/${mapId}/tokens/${tokenId}/effects/${effectId}`,
          'The requested token effect was not found.',
        );
      }
      token.effects.splice(index, 1);
      map.updatedAt = new Date().toISOString();
    },
  };
}
