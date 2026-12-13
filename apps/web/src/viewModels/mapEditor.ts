import type { AreaSpec, Cell, CellSet, GridType, Vertex, WallInput } from '../models/api/schema';

export type EdgeSide = 'north' | 'south' | 'west' | 'east';

export interface Segment {
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export const EDGE_SIDE_LABELS: Record<EdgeSide, string> = {
  north: 'nord',
  south: 'sud',
  west: 'ouest',
  east: 'est',
};

export function columnLabel(col: number): string {
  let column = col + 1;
  let label = '';
  while (column > 0) {
    const remainder = (column - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    column = Math.floor((column - 1) / 26);
  }
  return label;
}

export function cellName(cell: Cell): string {
  return `${columnLabel(cell.col)}${cell.row + 1}`;
}

export function parseCellName(text: string, cols: number, rows: number): Cell | null {
  const match = /^([A-Za-z]{1,2})\s*(\d{1,3})$/.exec(text.trim());
  if (match === null) {
    return null;
  }
  const letters = (match[1] ?? '').toUpperCase();
  let col = 0;
  for (const letter of letters) {
    col = col * 26 + (letter.charCodeAt(0) - 64);
  }
  const cell = { col: col - 1, row: Number(match[2]) - 1 };
  return cell.col >= 0 && cell.col < cols && cell.row >= 0 && cell.row < rows ? cell : null;
}

export function edgeSegment(from: Cell, to: Cell, side: EdgeSide): Segment | null {
  const horizontal = side === 'north' || side === 'south';
  if (horizontal && from.row !== to.row) {
    return null;
  }
  if (!horizontal && from.col !== to.col) {
    return null;
  }
  if (horizontal) {
    const y = side === 'north' ? from.row : from.row + 1;
    return {
      from: { x: Math.min(from.col, to.col), y },
      to: { x: Math.max(from.col, to.col) + 1, y },
    };
  }
  const x = side === 'west' ? from.col : from.col + 1;
  return {
    from: { x, y: Math.min(from.row, to.row) },
    to: { x, y: Math.max(from.row, to.row) + 1 },
  };
}

export function sidesTouching(segment: Segment, cell: Cell): EdgeSide[] {
  const sides: EdgeSide[] = [];
  const { from, to } = segment;
  if (from.y === to.y) {
    const low = Math.min(from.x, to.x);
    const high = Math.max(from.x, to.x);
    if (low <= cell.col && high >= cell.col + 1) {
      if (from.y === cell.row) sides.push('north');
      if (from.y === cell.row + 1) sides.push('south');
    }
  } else if (from.x === to.x) {
    const low = Math.min(from.y, to.y);
    const high = Math.max(from.y, to.y);
    if (low <= cell.row && high >= cell.row + 1) {
      if (from.x === cell.col) sides.push('west');
      if (from.x === cell.col + 1) sides.push('east');
    }
  }
  return sides;
}

export function segmentLabel(segment: Segment): string {
  const { from, to } = segment;
  if (from.y === to.y) {
    const row = Math.max(0, from.y - 1);
    const side = from.y === 0 ? 'nord' : 'sud';
    const first = cellName({ col: Math.min(from.x, to.x), row });
    const last = cellName({ col: Math.max(from.x, to.x) - 1, row });
    return `de ${first} à ${last}, côté ${side}`;
  }
  const col = Math.max(0, from.x - 1);
  const side = from.x === 0 ? 'ouest' : 'est';
  const first = cellName({ col, row: Math.min(from.y, to.y) });
  const last = cellName({ col, row: Math.max(from.y, to.y) - 1 });
  return `de ${first} à ${last}, côté ${side}`;
}

export interface GridPoint {
  x: number;
  y: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function nearestVertex(point: GridPoint, cols: number, rows: number): Vertex {
  return { x: clamp(Math.round(point.x), 0, cols), y: clamp(Math.round(point.y), 0, rows) };
}

export function nearestEdge(point: GridPoint, cols: number, rows: number): Segment {
  const x = clamp(point.x, 0, cols);
  const y = clamp(point.y, 0, rows);
  if (Math.abs(y - Math.round(y)) <= Math.abs(x - Math.round(x))) {
    const col = clamp(Math.floor(x), 0, cols - 1);
    const line = Math.round(y);
    return { from: { x: col, y: line }, to: { x: col + 1, y: line } };
  }
  const row = clamp(Math.floor(y), 0, rows - 1);
  const line = Math.round(x);
  return { from: { x: line, y: row }, to: { x: line, y: row + 1 } };
}

export function snapToAxis(from: Vertex, to: Vertex): Vertex {
  return Math.abs(to.x - from.x) >= Math.abs(to.y - from.y)
    ? { x: to.x, y: from.y }
    : { x: from.x, y: to.y };
}

export function segmentCells(segment: Segment): number {
  return Math.abs(segment.to.x - segment.from.x) + Math.abs(segment.to.y - segment.from.y);
}

interface AxisSpan {
  horizontal: boolean;
  line: number;
  low: number;
  high: number;
}

function axisSpan({ from, to }: Segment): AxisSpan | null {
  if (from.y === to.y && from.x !== to.x) {
    return {
      horizontal: true,
      line: from.y,
      low: Math.min(from.x, to.x),
      high: Math.max(from.x, to.x),
    };
  }
  if (from.x === to.x && from.y !== to.y) {
    return {
      horizontal: false,
      line: from.x,
      low: Math.min(from.y, to.y),
      high: Math.max(from.y, to.y),
    };
  }
  return null;
}

function spanSegment(horizontal: boolean, line: number, low: number, high: number): Segment {
  return horizontal
    ? { from: { x: low, y: line }, to: { x: high, y: line } }
    : { from: { x: line, y: low }, to: { x: line, y: high } };
}

function piecesAround(wall: Segment, door: Segment): Segment[] | null {
  const outer = axisSpan(wall);
  const inner = axisSpan(door);
  if (
    outer === null ||
    inner === null ||
    outer.horizontal !== inner.horizontal ||
    outer.line !== inner.line ||
    inner.low < outer.low ||
    inner.high > outer.high
  ) {
    return null;
  }
  const pieces: Segment[] = [];
  if (inner.low > outer.low) {
    pieces.push(spanSegment(outer.horizontal, outer.line, outer.low, inner.low));
  }
  if (outer.high > inner.high) {
    pieces.push(spanSegment(outer.horizontal, outer.line, inner.high, outer.high));
  }
  return pieces;
}

export function cutWalls(
  walls: readonly WallInput[],
  door: Segment,
): { walls: WallInput[]; cut: boolean } {
  let cut = false;
  const next = walls.flatMap((wall): WallInput[] => {
    const pieces = piecesAround(wall, door);
    if (pieces === null) {
      return [wall];
    }
    cut = true;
    return pieces.map((piece, index) =>
      index === 0 && wall.id !== undefined ? { id: wall.id, ...piece } : piece,
    );
  });
  return { walls: next, cut };
}

export function encodeCells(cols: number, rows: number, indices: ReadonlySet<number>): CellSet {
  const bytes = new Uint8Array(Math.ceil((cols * rows) / 8));
  for (const index of indices) {
    if (index >= 0 && index < cols * rows) {
      const byteIndex = Math.floor(index / 8);
      bytes[byteIndex] = (bytes[byteIndex] ?? 0) | (1 << (7 - (index % 8)));
    }
  }
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return { encoding: 'bitset', data: btoa(binary) };
}

function hexCube(cell: Cell): { x: number; z: number; y: number } {
  const x = cell.col - (cell.row - (cell.row & 1)) / 2;
  const z = cell.row;
  return { x, z, y: -x - z };
}

export function cellDistance(gridType: GridType, from: Cell, to: Cell): number {
  if (gridType === 'hex') {
    const a = hexCube(from);
    const b = hexCube(to);
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
  }
  return Math.max(Math.abs(from.col - to.col), Math.abs(from.row - to.row));
}

export function formatMeters(cells: number, cellSizeMeters: number): string {
  return `${(cells * cellSizeMeters).toLocaleString('fr-FR')} m`;
}

export const TEMPLATE_SHAPE_LABELS: Record<AreaSpec['shape'], string> = {
  sphere: 'Sphère',
  cone: 'Cône',
  line: 'Ligne',
  cube: 'Cube',
  cylinder: 'Cylindre',
};

export function templateLabel(
  area: AreaSpec,
  label: string | null,
  cellCount: number,
  isPublic: boolean,
): string {
  const origin = cellName({ col: Math.floor(area.origin.x), row: Math.floor(area.origin.y) });
  const size = `${area.sizeMeters.toLocaleString('fr-FR')} m`;
  return [
    `${TEMPLATE_SHAPE_LABELS[area.shape]} de ${size}`,
    label === null ? null : `« ${label} »`,
    `depuis ${origin}`,
    area.directionDegrees === undefined ? null : `vers ${area.directionDegrees}°`,
    `: ${cellCount} case${cellCount > 1 ? 's' : ''}`,
    isPublic ? null : '(réservé au MJ)',
  ]
    .filter((part): part is string => part !== null)
    .join(' ');
}
