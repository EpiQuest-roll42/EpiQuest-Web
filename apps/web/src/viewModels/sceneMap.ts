import type {
  CellSet,
  HealthState,
  MapGmView,
  MapPartyView,
  ScenePartyView,
} from '../models/api/schema';

export type PlayerTurn = {
  tokenId: string;
  name: string;
  isCurrentTurn: boolean;
  conditions: string[];
} & (
  | { kind: 'character'; hitPoints: { current: number; max: number } }
  | { kind: 'creature'; healthState: HealthState }
);

export interface PlayerShownDocument {
  id: string;
  title: string;
  body: string | null;
}

export interface PlayerMapToken {
  tokenId: string;
  col: number;
  row: number;
  kind: 'character';
  name: string;
  hitPoints: { current: number; max: number };
}

export interface PlayerMapCreatureToken {
  tokenId: string;
  col: number;
  row: number;
  kind: 'creature';
  name: string;
  healthState: 'unharmed' | 'wounded' | 'down';
  hidden?: boolean;
}

export type PlayerMapTokenViewState = PlayerMapToken | PlayerMapCreatureToken;

export interface PlayerMapCell {
  col: number;
  row: number;
  visibility: 'visible' | 'explored' | 'hidden';
  areas: string[];
  decor: string[];
  tokens: PlayerMapTokenViewState[];
}

export interface PlayerMapSegment {
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export interface PlayerMapDoor extends PlayerMapSegment {
  state: 'open' | 'closed';
}

export interface PlayerMapViewState {
  name: string;
  gridType: MapPartyView['grid']['type'];
  cols: number;
  rows: number;
  cells: PlayerMapCell[];
  walls: PlayerMapSegment[];
  doors: PlayerMapDoor[];
}

export interface PlayerSceneViewState {
  round: number | null;
  turns: PlayerTurn[];
  currentTurnLabel: string | null;
  map: PlayerMapViewState | null;
  document: PlayerShownDocument | null;
}

export function toPlayerSceneView(scene: ScenePartyView): PlayerSceneViewState {
  const conditions = new Map(
    (scene.activeMap?.tokens ?? []).map((token) => [
      token.id,
      token.conditions.map(({ name }) => name),
    ]),
  );
  return {
    round: scene.round,
    turns: scene.initiative.map((entry): PlayerTurn => {
      const common = {
        tokenId: entry.tokenId,
        isCurrentTurn: entry.tokenId === scene.currentTurn,
        conditions: conditions.get(entry.tokenId) ?? [],
      };
      return entry.kind === 'character'
        ? {
            ...common,
            kind: 'character',
            name: entry.name,
            hitPoints: { current: entry.hitPoints.current, max: entry.hitPoints.max },
          }
        : { ...common, kind: 'creature', name: entry.displayName, healthState: entry.healthState };
    }),
    currentTurnLabel: getCurrentTurnLabel(scene),
    map: scene.activeMap === null ? null : toPlayerMapView(scene.activeMap),
    document:
      scene.document === null
        ? null
        : {
            id: scene.document.id,
            title: scene.document.title,
            body: scene.document.body,
          },
  };
}

export function toPlayerMapView(map: MapPartyView): PlayerMapViewState {
  if (
    !Number.isInteger(map.grid.cols) ||
    map.grid.cols < 1 ||
    !Number.isInteger(map.grid.rows) ||
    map.grid.rows < 1
  ) {
    throw new Error('La carte contient une grille invalide.');
  }

  const cellCount = map.grid.cols * map.grid.rows;
  const visibleCells = decodeCellSet(map.fog.visible, cellCount);
  const exploredCells = decodeCellSet(map.fog.explored, cellCount);
  const cells: PlayerMapCell[] = Array.from({ length: cellCount }, (_, index) => {
    const row = Math.floor(index / map.grid.cols);
    const col = index % map.grid.cols;
    const visibility: PlayerMapCell['visibility'] = visibleCells.has(index)
      ? 'visible'
      : exploredCells.has(index)
        ? 'explored'
        : 'hidden';
    return {
      col,
      row,
      visibility,
      areas: [],
      decor: [],
      tokens: [],
    };
  });

  const cellAt = (index: number) => cells[index];
  for (const area of map.areas) {
    for (const index of decodeCellSet(area.cells, cellCount)) {
      const cell = cellAt(index);
      if (cell !== undefined && cell.visibility !== 'hidden') {
        cell.areas.push(area.name);
      }
    }
  }

  for (const decor of map.decor) {
    const index = cellIndex(decor.cell.col, decor.cell.row, map.grid.cols, cellCount);
    const cell = cellAt(index);
    if (cell !== undefined && cell.visibility !== 'hidden') {
      cell.decor.push(decor.kind);
    }
  }

  for (const token of map.tokens) {
    const index = cellIndex(token.cell.col, token.cell.row, map.grid.cols, cellCount);
    const cell = cellAt(index);
    if (
      cell === undefined ||
      cell.visibility === 'hidden' ||
      (token.kind === 'creature' && cell.visibility !== 'visible')
    ) {
      continue;
    }

    cell.tokens.push(
      token.kind === 'character'
        ? {
            tokenId: token.id,
            col: token.cell.col,
            row: token.cell.row,
            kind: 'character',
            name: token.name,
            hitPoints: { current: token.hitPoints.current, max: token.hitPoints.max },
          }
        : {
            tokenId: token.id,
            col: token.cell.col,
            row: token.cell.row,
            kind: 'creature',
            name: token.displayName,
            healthState: token.healthState,
          },
    );
  }

  return {
    name: map.name,
    gridType: map.grid.type,
    cols: map.grid.cols,
    rows: map.grid.rows,
    cells,
    walls: map.walls,
    doors: map.doors,
  };
}

function cellIndex(col: number, row: number, cols: number, cellCount: number): number {
  const index = row * cols + col;
  return Number.isInteger(col) &&
    Number.isInteger(row) &&
    col >= 0 &&
    col < cols &&
    row >= 0 &&
    index >= 0 &&
    index < cellCount
    ? index
    : -1;
}

export function decodeCellSet(cellSet: CellSet, cellCount: number): Set<number> {
  if (cellSet.encoding !== 'bitset') {
    throw new Error('La carte contient un brouillard invalide.');
  }

  const binary = atob(cellSet.data);
  const byteCount = Math.ceil(cellCount / 8);
  if (binary.length !== byteCount) {
    throw new Error('La carte contient un brouillard invalide.');
  }

  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const remainingBits = cellCount % 8;
  const lastByte = bytes[bytes.length - 1];
  if (
    remainingBits > 0 &&
    lastByte !== undefined &&
    (lastByte & ((1 << (8 - remainingBits)) - 1)) !== 0
  ) {
    throw new Error('La carte contient un brouillard invalide.');
  }

  const indices = new Set<number>();
  for (let index = 0; index < cellCount; index += 1) {
    const byte = bytes[Math.floor(index / 8)];
    if (byte !== undefined && (byte & (1 << (7 - (index % 8)))) !== 0) {
      indices.add(index);
    }
  }
  return indices;
}

export function getCurrentTurnLabel(scene: ScenePartyView): string | null {
  if (scene.round === null) {
    return null;
  }
  if (scene.currentTurn === null) {
    return 'Tour du MJ';
  }

  const activeTurn = scene.initiative.find((entry) => entry.tokenId === scene.currentTurn);
  if (activeTurn === undefined) {
    return 'Tour en cours';
  }

  const name = activeTurn.kind === 'character' ? activeTurn.name : activeTurn.displayName;
  return `Au tour de ${name}`;
}

export interface GmMapCharacter {
  name: string;
  hitPoints: { current: number; max: number; temporary: number };
}

function allCells(cols: number, rows: number): CellSet {
  const count = cols * rows;
  const bytes = new Uint8Array(Math.ceil(count / 8));
  for (let index = 0; index < count; index += 1) {
    bytes[Math.floor(index / 8)] = (bytes[Math.floor(index / 8)] ?? 0) | (1 << (7 - (index % 8)));
  }
  return { encoding: 'bitset', data: btoa(String.fromCharCode(...bytes)) };
}

export function creatureHealth(hitPoints: { current: number; max: number }): HealthState {
  if (hitPoints.current <= 0) {
    return 'down';
  }
  return hitPoints.current < hitPoints.max ? 'wounded' : 'unharmed';
}

export function toGmMapView(
  map: MapGmView,
  characters: ReadonlyMap<string, GmMapCharacter>,
): PlayerMapViewState {
  const everything = allCells(map.grid.cols, map.grid.rows);
  const view = toPlayerMapView({
    view: 'party',
    id: map.id,
    name: map.name,
    grid: map.grid,
    background: null,
    walls: map.walls,
    doors: map.doors,
    areas: map.areas,
    decor: map.decor,
    tokens: map.tokens.map((token) =>
      token.kind === 'character'
        ? {
            kind: 'character',
            id: token.id,
            cell: token.cell,
            characterId: token.characterId,
            name: characters.get(token.characterId)?.name ?? 'Personnage',
            hitPoints: characters.get(token.characterId)?.hitPoints ?? {
              current: 0,
              max: 0,
              temporary: 0,
            },
            conditions: [],
          }
        : {
            kind: 'creature',
            id: token.id,
            cell: token.cell,
            displayName: token.displayName,
            healthState: creatureHealth(token.hitPoints),
            conditions: [],
          },
    ),
    fog: { visible: everything, explored: everything },
    templates: [],
  });
  const cellCount = map.grid.cols * map.grid.rows;
  const seenByPlayers = decodeCellSet(map.fog.visible, cellCount);
  const hiddenTokens = new Set(
    map.tokens.flatMap((token) =>
      token.kind === 'creature' && (token.hidden || token.layer === 'gm') ? [token.id] : [],
    ),
  );
  return {
    ...view,
    cells: view.cells.map((cell, index) => ({
      ...cell,
      visibility: seenByPlayers.has(index) ? 'visible' : 'explored',
      tokens: cell.tokens.map((token) =>
        token.kind === 'creature' && hiddenTokens.has(token.tokenId)
          ? { ...token, hidden: true }
          : token,
      ),
    })),
  };
}

export const DECOR_LABELS: Readonly<Record<string, string>> = {
  lantern: 'Lanterne',
  trap: 'Piège',
  chest: 'Coffre',
  table: 'Table',
  pillar: 'Pilier',
  rubble: 'Éboulis',
};

export function decorLabel(kind: string): string {
  return DECOR_LABELS[kind] ?? kind;
}
