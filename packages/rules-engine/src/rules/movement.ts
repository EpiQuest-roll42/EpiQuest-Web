import { gridPointPosition, type AreaCell, type AreaGrid, type AreaPoint } from './area-cells.js';

export interface MovementSegment {
  from: AreaPoint;
  to: AreaPoint;
}

export type MovementOccupant = 'ally' | 'hostile' | null;

export interface MovementMap {
  grid: AreaGrid;
  barriers: readonly MovementSegment[];
  isDifficult?: (cell: AreaCell) => boolean;
  occupantAt?: (cell: AreaCell) => MovementOccupant;
}

export type MovementProblem = 'invalid_path' | 'move_blocked' | 'movement_exceeded';

export type PathCheck =
  | { ok: true; costMeters: number; destination: AreaCell }
  | { ok: false; problem: MovementProblem; index: number };

export interface ReachableCell {
  cell: AreaCell;
  costMeters: number;
}

export class MovementCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MovementCalculationError';
  }
}

const TOLERANCE = 1e-9;

const SQUARE_NEIGHBOURS: readonly [number, number][] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

function assertGrid(grid: AreaGrid): void {
  if (!Number.isSafeInteger(grid.cols) || grid.cols < 1) {
    throw new MovementCalculationError('The grid needs at least one column.');
  }
  if (!Number.isSafeInteger(grid.rows) || grid.rows < 1) {
    throw new MovementCalculationError('The grid needs at least one row.');
  }
  if (!(Number.isFinite(grid.cellSizeMeters) && grid.cellSizeMeters > 0)) {
    throw new MovementCalculationError('The cell size must be a positive number.');
  }
}

function hexCube(cell: AreaCell): { x: number; y: number; z: number } {
  const x = cell.col - (cell.row - (cell.row & 1)) / 2;
  const z = cell.row;
  return { x, y: -x - z, z };
}

function cellKey(cell: AreaCell): string {
  return `${cell.col},${cell.row}`;
}

export function isCellInGrid(grid: AreaGrid, cell: AreaCell): boolean {
  return (
    Number.isSafeInteger(cell.col) &&
    Number.isSafeInteger(cell.row) &&
    cell.col >= 0 &&
    cell.col < grid.cols &&
    cell.row >= 0 &&
    cell.row < grid.rows
  );
}

export function cellSteps(grid: Pick<AreaGrid, 'type'>, from: AreaCell, to: AreaCell): number {
  if (grid.type === 'hex') {
    const a = hexCube(from);
    const b = hexCube(to);
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
  }
  return Math.max(Math.abs(from.col - to.col), Math.abs(from.row - to.row));
}

export function cellDistanceMeters(grid: AreaGrid, from: AreaCell, to: AreaCell): number {
  return cellSteps(grid, from, to) * grid.cellSizeMeters;
}

export function neighbourCells(grid: AreaGrid, cell: AreaCell): AreaCell[] {
  const candidates =
    grid.type === 'hex'
      ? (cell.row & 1) === 1
        ? [
            [0, -1],
            [1, -1],
            [-1, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ]
        : [
            [-1, -1],
            [0, -1],
            [-1, 0],
            [1, 0],
            [-1, 1],
            [0, 1],
          ]
      : SQUARE_NEIGHBOURS;
  return candidates
    .map(([dc, dr]) => ({ col: cell.col + (dc ?? 0), row: cell.row + (dr ?? 0) }))
    .filter((next) => isCellInGrid(grid, next));
}

function cellCenter(grid: AreaGrid, cell: AreaCell): AreaPoint {
  return gridPointPosition(grid, { x: cell.col + 0.5, y: cell.row + 0.5 });
}

function orientation(a: AreaPoint, b: AreaPoint, c: AreaPoint): number {
  const value = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  return Math.abs(value) < TOLERANCE ? 0 : Math.sign(value);
}

function onSegment(a: AreaPoint, b: AreaPoint, point: AreaPoint): boolean {
  return (
    Math.min(a.x, b.x) - TOLERANCE <= point.x &&
    point.x <= Math.max(a.x, b.x) + TOLERANCE &&
    Math.min(a.y, b.y) - TOLERANCE <= point.y &&
    point.y <= Math.max(a.y, b.y) + TOLERANCE
  );
}

function segmentsTouch(a: AreaPoint, b: AreaPoint, c: AreaPoint, d: AreaPoint): boolean {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  if (o1 !== o2 && o3 !== o4) {
    return true;
  }
  return (
    (o1 === 0 && onSegment(a, b, c)) ||
    (o2 === 0 && onSegment(a, b, d)) ||
    (o3 === 0 && onSegment(c, d, a)) ||
    (o4 === 0 && onSegment(c, d, b))
  );
}

function crossesBarrier(map: MovementMap, from: AreaCell, to: AreaCell): boolean {
  const start = cellCenter(map.grid, from);
  const end = cellCenter(map.grid, to);
  return map.barriers.some((barrier) =>
    segmentsTouch(
      start,
      end,
      gridPointPosition(map.grid, barrier.from),
      gridPointPosition(map.grid, barrier.to),
    ),
  );
}

export function isStepBlocked(map: MovementMap, from: AreaCell, to: AreaCell): boolean {
  const diagonal = map.grid.type === 'square' && from.col !== to.col && from.row !== to.row;
  if (!diagonal) {
    return crossesBarrier(map, from, to);
  }
  const corners = [
    { col: to.col, row: from.row },
    { col: from.col, row: to.row },
  ];
  return corners.every(
    (corner) => crossesBarrier(map, from, corner) || crossesBarrier(map, corner, to),
  );
}

function stepCost(map: MovementMap, to: AreaCell): number {
  return map.grid.cellSizeMeters * (map.isDifficult?.(to) === true ? 2 : 1);
}

export function checkPath(
  map: MovementMap,
  start: AreaCell,
  path: readonly AreaCell[],
  budgetMeters: number | null = null,
): PathCheck {
  assertGrid(map.grid);
  if (!isCellInGrid(map.grid, start)) {
    throw new MovementCalculationError('The start cell must be inside the grid.');
  }
  if (path.length === 0) {
    return { ok: false, problem: 'invalid_path', index: 0 };
  }

  let current = start;
  let total = 0;
  for (const [index, next] of path.entries()) {
    if (!isCellInGrid(map.grid, next) || cellSteps(map.grid, current, next) !== 1) {
      return { ok: false, problem: 'invalid_path', index };
    }
    if (map.occupantAt?.(next) === 'hostile' || isStepBlocked(map, current, next)) {
      return { ok: false, problem: 'move_blocked', index };
    }
    total += stepCost(map, next);
    if (budgetMeters !== null && total > budgetMeters + TOLERANCE) {
      return { ok: false, problem: 'movement_exceeded', index };
    }
    current = next;
  }
  if (map.occupantAt?.(current) === 'ally') {
    return { ok: false, problem: 'move_blocked', index: path.length - 1 };
  }
  return { ok: true, costMeters: total, destination: current };
}

function explore(
  map: MovementMap,
  start: AreaCell,
  budgetMeters: number | null,
): Map<string, { cell: AreaCell; costMeters: number; previous: string | null }> {
  assertGrid(map.grid);
  if (!isCellInGrid(map.grid, start)) {
    throw new MovementCalculationError('The start cell must be inside the grid.');
  }
  const best = new Map<string, { cell: AreaCell; costMeters: number; previous: string | null }>([
    [cellKey(start), { cell: start, costMeters: 0, previous: null }],
  ]);
  const queue: { cell: AreaCell; costMeters: number }[] = [{ cell: start, costMeters: 0 }];
  while (queue.length > 0) {
    queue.sort((a, b) => a.costMeters - b.costMeters);
    const current = queue.shift();
    if (current === undefined) {
      break;
    }
    if ((best.get(cellKey(current.cell))?.costMeters ?? Infinity) < current.costMeters) {
      continue;
    }
    for (const next of neighbourCells(map.grid, current.cell)) {
      if (map.occupantAt?.(next) === 'hostile' || isStepBlocked(map, current.cell, next)) {
        continue;
      }
      const costMeters = current.costMeters + stepCost(map, next);
      if (budgetMeters !== null && costMeters > budgetMeters + TOLERANCE) {
        continue;
      }
      const key = cellKey(next);
      if (costMeters + TOLERANCE < (best.get(key)?.costMeters ?? Infinity)) {
        best.set(key, { cell: next, costMeters, previous: cellKey(current.cell) });
        queue.push({ cell: next, costMeters });
      }
    }
  }
  return best;
}

export function reachableCells(
  map: MovementMap,
  start: AreaCell,
  budgetMeters: number | null,
): ReachableCell[] {
  return [...explore(map, start, budgetMeters).values()]
    .filter(({ cell }) => cellKey(cell) !== cellKey(start) && map.occupantAt?.(cell) !== 'ally')
    .map(({ cell, costMeters }) => ({ cell, costMeters }));
}

export function findPath(
  map: MovementMap,
  start: AreaCell,
  goal: AreaCell,
  budgetMeters: number | null = null,
): { path: AreaCell[]; costMeters: number } | null {
  if (!isCellInGrid(map.grid, goal) || map.occupantAt?.(goal) === 'ally') {
    return null;
  }
  const best = explore(map, start, budgetMeters);
  const reached = best.get(cellKey(goal));
  if (reached === undefined || cellKey(goal) === cellKey(start)) {
    return null;
  }
  const path: AreaCell[] = [];
  let key: string | null = cellKey(goal);
  while (key !== null && key !== cellKey(start)) {
    const step = best.get(key);
    if (step === undefined) {
      return null;
    }
    path.unshift(step.cell);
    key = step.previous;
  }
  return { path, costMeters: reached.costMeters };
}
