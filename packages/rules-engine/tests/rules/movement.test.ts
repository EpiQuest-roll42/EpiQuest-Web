import { describe, expect, it } from 'vitest';
import {
  cellSteps,
  checkPath,
  findPath,
  isStepBlocked,
  MovementCalculationError,
  neighbourCells,
  reachableCells,
} from '../../src/index.js';
import type { AreaCell, AreaGrid, MovementMap, MovementSegment } from '../../src/index.js';

const SQUARE: AreaGrid = { type: 'square', cols: 8, rows: 8, cellSizeMeters: 1.5 };
const HEX: AreaGrid = { type: 'hex', cols: 6, rows: 6, cellSizeMeters: 1.5 };

function squareMap(
  barriers: MovementSegment[] = [],
  extra: Partial<MovementMap> = {},
): MovementMap {
  return { grid: SQUARE, barriers, ...extra };
}

function cells(...pairs: [number, number][]): AreaCell[] {
  return pairs.map(([col, row]) => ({ col, row }));
}

const WALL_UNDER_ROW_0: MovementSegment = { from: { x: 0, y: 1 }, to: { x: 4, y: 1 } };

describe('grid steps', () => {
  it('counts a diagonal as one step on a square grid and uses cube distance on hexes', () => {
    expect(cellSteps(SQUARE, { col: 0, row: 0 }, { col: 3, row: 2 })).toBe(3);
    expect(cellSteps(HEX, { col: 0, row: 0 }, { col: 0, row: 2 })).toBe(2);
    expect(cellSteps(HEX, { col: 0, row: 1 }, { col: 1, row: 0 })).toBe(1);
  });

  it('lists the neighbours inside the grid', () => {
    expect(neighbourCells(SQUARE, { col: 0, row: 0 })).toHaveLength(3);
    expect(neighbourCells(SQUARE, { col: 3, row: 3 })).toHaveLength(8);
    expect(neighbourCells(HEX, { col: 2, row: 1 })).toEqual(
      cells([2, 0], [3, 0], [1, 1], [3, 1], [2, 2], [3, 2]),
    );
  });
});

describe('isStepBlocked', () => {
  it('blocks a step through a wall or a closed door, and a diagonal around both sides', () => {
    const map = squareMap([WALL_UNDER_ROW_0]);
    expect(isStepBlocked(map, { col: 1, row: 0 }, { col: 1, row: 1 })).toBe(true);
    expect(isStepBlocked(map, { col: 0, row: 0 }, { col: 1, row: 1 })).toBe(true);
    expect(isStepBlocked(map, { col: 1, row: 0 }, { col: 2, row: 0 })).toBe(false);
  });

  it('lets a diagonal pass around the end of a wall', () => {
    const map = squareMap([{ from: { x: 0, y: 1 }, to: { x: 1, y: 1 } }]);
    expect(isStepBlocked(map, { col: 1, row: 0 }, { col: 0, row: 1 })).toBe(false);
    expect(isStepBlocked(map, { col: 0, row: 0 }, { col: 0, row: 1 })).toBe(true);
  });
});

describe('checkPath', () => {
  it('accepts a path within the budget and gives its cost in meters', () => {
    expect(checkPath(squareMap(), { col: 0, row: 0 }, cells([1, 1], [2, 2], [3, 2]), 9)).toEqual({
      ok: true,
      costMeters: 4.5,
      destination: { col: 3, row: 2 },
    });
  });

  it('refuses an empty path, a jump and a cell outside the grid', () => {
    const map = squareMap();
    expect(checkPath(map, { col: 0, row: 0 }, [])).toEqual({
      ok: false,
      problem: 'invalid_path',
      index: 0,
    });
    expect(checkPath(map, { col: 0, row: 0 }, cells([1, 0], [3, 0]))).toEqual({
      ok: false,
      problem: 'invalid_path',
      index: 1,
    });
    expect(checkPath(map, { col: 0, row: 0 }, cells([-1, 0]))).toEqual({
      ok: false,
      problem: 'invalid_path',
      index: 0,
    });
  });

  it('refuses a path through a wall, a hostile creature or ending on an ally', () => {
    const occupants = new Map([
      ['5,5', 'hostile'],
      ['6,6', 'ally'],
    ] as const);
    const map = squareMap([WALL_UNDER_ROW_0], {
      occupantAt: (cell) => occupants.get(`${cell.col},${cell.row}`) ?? null,
    });
    expect(checkPath(map, { col: 1, row: 0 }, cells([1, 1]))).toMatchObject({
      ok: false,
      problem: 'move_blocked',
    });
    expect(checkPath(map, { col: 4, row: 4 }, cells([5, 5], [6, 5]))).toMatchObject({
      ok: false,
      problem: 'move_blocked',
      index: 0,
    });
    expect(checkPath(map, { col: 5, row: 6 }, cells([6, 6]))).toMatchObject({
      ok: false,
      problem: 'move_blocked',
    });
    expect(checkPath(map, { col: 5, row: 6 }, cells([6, 6], [7, 6]))).toMatchObject({
      ok: true,
      destination: { col: 7, row: 6 },
    });
  });

  it('refuses a path longer than the movement left, difficult terrain counting double', () => {
    const map = squareMap([], { isDifficult: (cell) => cell.col === 2 });
    expect(checkPath(map, { col: 0, row: 0 }, cells([1, 0], [2, 0], [3, 0]), 4.5)).toEqual({
      ok: false,
      problem: 'movement_exceeded',
      index: 2,
    });
    expect(checkPath(map, { col: 0, row: 0 }, cells([1, 0], [2, 0], [3, 0]), 6)).toMatchObject({
      ok: true,
      costMeters: 6,
    });
  });

  it('refuses a start outside the grid', () => {
    expect(() => checkPath(squareMap(), { col: 9, row: 0 }, cells([8, 0]))).toThrow(
      MovementCalculationError,
    );
  });
});

describe('reachableCells and findPath', () => {
  it('lists the cells within the movement left, walls and hostile creatures included', () => {
    const map = squareMap([WALL_UNDER_ROW_0], {
      occupantAt: (cell) => (cell.col === 1 && cell.row === 0 ? 'hostile' : null),
    });
    const reachable = reachableCells(map, { col: 0, row: 0 }, 1.5).map(({ cell }) => cell);
    expect(reachable).toEqual([]);
    expect(reachableCells(squareMap(), { col: 0, row: 0 }, 1.5)).toHaveLength(3);
    expect(reachableCells(squareMap(), { col: 3, row: 3 }, 3)).toHaveLength(24);
  });

  it('finds the shortest path around a wall', () => {
    const result = findPath(squareMap([WALL_UNDER_ROW_0]), { col: 1, row: 0 }, { col: 1, row: 1 });
    expect(result?.costMeters).toBe(9);
    expect(result?.path.at(-1)).toEqual({ col: 1, row: 1 });
    expect(result?.path).toHaveLength(6);
    expect(findPath(squareMap(), { col: 0, row: 0 }, { col: 7, row: 7 }, 3)).toBeNull();
    expect(findPath(squareMap(), { col: 0, row: 0 }, { col: 0, row: 0 })).toBeNull();
  });

  it('finds a path on a hex grid', () => {
    expect(findPath({ grid: HEX, barriers: [] }, { col: 0, row: 0 }, { col: 0, row: 2 })).toEqual({
      path: cells([0, 1], [0, 2]),
      costMeters: 3,
    });
  });
});
