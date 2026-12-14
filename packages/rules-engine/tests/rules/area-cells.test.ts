import { describe, expect, it } from 'vitest';
import { AreaCalculationError, areaCells, gridPointPosition } from '../../src/index.js';
import type { AreaDefinition, AreaGrid } from '../../src/index.js';

const SQUARE: AreaGrid = { type: 'square', cols: 10, rows: 8, cellSizeMeters: 1.5 };
const HEX: AreaGrid = { type: 'hex', cols: 5, rows: 5, cellSizeMeters: 1.5 };

function cells(area: AreaDefinition, grid: AreaGrid = SQUARE): [number, number][] {
  return areaCells(grid, area).map(({ col, row }) => [col, row]);
}

describe('areaCells', () => {
  it('touches the cells whose center lies within a sphere radius', () => {
    expect(cells({ shape: 'sphere', sizeMeters: 1.5, origin: { x: 2.5, y: 3.5 } })).toEqual([
      [2, 2],
      [1, 3],
      [2, 3],
      [3, 3],
      [2, 4],
    ]);
    expect(cells({ shape: 'sphere', sizeMeters: 3, origin: { x: 4.5, y: 3.5 } })).toHaveLength(13);
  });

  it('treats a cylinder like a sphere on the map', () => {
    const origin = { x: 4.5, y: 3.5 };
    expect(cells({ shape: 'cylinder', sizeMeters: 3, origin })).toEqual(
      cells({ shape: 'sphere', sizeMeters: 3, origin }),
    );
  });

  it('keeps only the origin cell for a sphere of size zero', () => {
    expect(cells({ shape: 'sphere', sizeMeters: 0, origin: { x: 4.5, y: 3.5 } })).toEqual([[4, 3]]);
  });

  it('clips the area to the grid', () => {
    expect(cells({ shape: 'sphere', sizeMeters: 1.5, origin: { x: 0.5, y: 0.5 } })).toEqual([
      [0, 0],
      [1, 0],
      [0, 1],
    ]);
  });

  it('widens a cone as far from its origin as it is long, without the origin cell', () => {
    expect(
      cells({ shape: 'cone', sizeMeters: 4.5, origin: { x: 4.5, y: 3.5 }, directionDegrees: 0 }),
    ).toEqual([
      [3, 0],
      [4, 0],
      [5, 0],
      [3, 1],
      [4, 1],
      [5, 1],
      [4, 2],
    ]);
  });

  it('draws a line along its direction, with its width, without the origin cell', () => {
    expect(
      cells({
        shape: 'line',
        sizeMeters: 6,
        widthMeters: 1.5,
        origin: { x: 0.5, y: 0.5 },
        directionDegrees: 90,
      }),
    ).toEqual([
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
    ]);
    expect(
      cells({ shape: 'line', sizeMeters: 3, origin: { x: 2.5, y: 0.5 }, directionDegrees: 180 }),
    ).toEqual([
      [2, 1],
      [2, 2],
    ]);
  });

  it('centers a cube on its origin', () => {
    expect(cells({ shape: 'cube', sizeMeters: 4.5, origin: { x: 2.5, y: 3.5 } })).toEqual([
      [1, 2],
      [2, 2],
      [3, 2],
      [1, 3],
      [2, 3],
      [3, 3],
      [1, 4],
      [2, 4],
      [3, 4],
    ]);
    expect(cells({ shape: 'cube', sizeMeters: 1.5, origin: { x: 2.5, y: 3.5 } })).toEqual([[2, 3]]);
  });

  it('measures a hexagonal grid in odd-r offset coordinates', () => {
    expect(cells({ shape: 'sphere', sizeMeters: 1.5, origin: { x: 2.5, y: 2.5 } }, HEX)).toEqual([
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
      [3, 2],
      [1, 3],
      [2, 3],
    ]);
    expect(gridPointPosition(HEX, { x: 1.5, y: 1.5 })).toEqual({
      x: 2,
      y: 1.5 * (Math.sqrt(3) / 2),
    });
    expect(gridPointPosition(SQUARE, { x: 1.5, y: 1.5 })).toEqual({ x: 1.5, y: 1.5 });
  });

  it.each([
    [{ shape: 'sphere', sizeMeters: -1, origin: { x: 1, y: 1 } }, SQUARE],
    [{ shape: 'sphere', sizeMeters: Number.NaN, origin: { x: 1, y: 1 } }, SQUARE],
    [{ shape: 'cone', sizeMeters: 3, origin: { x: 1, y: 1 }, directionDegrees: 360 }, SQUARE],
    [{ shape: 'line', sizeMeters: 3, origin: { x: 1, y: 1 }, widthMeters: 0 }, SQUARE],
    [{ shape: 'sphere', sizeMeters: 3, origin: { x: Number.POSITIVE_INFINITY, y: 1 } }, SQUARE],
    [
      { shape: 'sphere', sizeMeters: 3, origin: { x: 1, y: 1 } },
      { ...SQUARE, cols: 0 },
    ],
    [
      { shape: 'sphere', sizeMeters: 3, origin: { x: 1, y: 1 } },
      { ...SQUARE, cellSizeMeters: 0 },
    ],
  ] satisfies [AreaDefinition, AreaGrid][])('refuses an invalid input (%#)', (area, grid) => {
    expect(() => areaCells(grid, area)).toThrow(AreaCalculationError);
  });
});
