import { gridPointPosition } from '@lanterne/rules-engine';
import { describe, expect, it } from 'vitest';
import {
  boardSize,
  CELL_SIZE,
  cellAtPoint,
  cellsAlong,
  cellCenter,
  cellPolygon,
  clampViewport,
  fitScale,
  MAX_ZOOM,
  outlineSegments,
  tokenSlots,
  vertexPoint,
  zoomViewport,
} from '../views/scene/mapGeometry';

const board = { width: 400, height: 200 };
const frame = { width: 800, height: 400 };

describe('map geometry', () => {
  it('measures a square board in cells of the same size', () => {
    expect(boardSize('square', 10, 5)).toEqual({ width: 10 * CELL_SIZE, height: 5 * CELL_SIZE });
    expect(cellCenter('square', 2, 3)).toEqual({ x: 2.5 * CELL_SIZE, y: 3.5 * CELL_SIZE });
    expect(cellPolygon('square', 1, 1)).toEqual([
      { x: CELL_SIZE, y: CELL_SIZE },
      { x: 2 * CELL_SIZE, y: CELL_SIZE },
      { x: 2 * CELL_SIZE, y: 2 * CELL_SIZE },
      { x: CELL_SIZE, y: 2 * CELL_SIZE },
    ]);
    expect(vertexPoint({ x: 3, y: 4 })).toEqual({ x: 3 * CELL_SIZE, y: 4 * CELL_SIZE });
  });

  it('shifts the odd rows of a hexagonal grid by half a cell, like the rules engine', () => {
    for (const [col, row] of [
      [0, 0],
      [3, 1],
      [2, 4],
      [5, 7],
    ] as const) {
      const corner = gridPointPosition({ type: 'hex' }, { x: col, y: row });
      const center = cellCenter('hex', col, row);
      const first = cellCenter('hex', 0, 0);
      expect(center.x - first.x).toBeCloseTo(corner.x * CELL_SIZE);
      expect(center.y - first.y).toBeCloseTo(corner.y * CELL_SIZE);
    }
  });

  it('draws pointy-top hexagons one cell wide that tile without gaps', () => {
    const hexagon = cellPolygon('hex', 0, 0);
    const xs = hexagon.map(({ x }) => x);
    expect(hexagon).toHaveLength(6);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(CELL_SIZE);
    expect(hexagon[0]?.x).toBeCloseTo(cellCenter('hex', 0, 0).x);

    const size = boardSize('hex', 4, 3);
    expect(size.width).toBeCloseTo(4.5 * CELL_SIZE);
    const lastRow = cellPolygon('hex', 3, 2).map(({ y }) => y);
    expect(Math.max(...lastRow)).toBeCloseTo(size.height);
  });

  it('fits the board inside the frame without stretching it', () => {
    expect(fitScale(board, frame)).toBe(2);
    expect(fitScale(board, { width: 200, height: 400 })).toBe(0.5);
    expect(fitScale(board, { width: 0, height: 0 })).toBe(1);
  });

  it('centres a board smaller than the frame, and keeps a zoomed board covering it', () => {
    expect(clampViewport({ zoom: 1, x: 50, y: -30 }, board, { width: 800, height: 600 })).toEqual({
      zoom: 1,
      x: 0,
      y: 100,
    });
    expect(clampViewport({ zoom: 2, x: 100, y: -5000 }, board, frame)).toEqual({
      zoom: 2,
      x: 0,
      y: -400,
    });
    expect(clampViewport({ zoom: 10, x: 0, y: 0 }, board, frame).zoom).toBe(MAX_ZOOM);
    expect(clampViewport({ zoom: 0.2, x: 0, y: 0 }, board, frame).zoom).toBe(1);
  });

  it('zooms around the pointed spot, and comes back to the fitted view', () => {
    const zoomed = zoomViewport({ zoom: 1, x: 0, y: 0 }, 2, { x: 400, y: 200 }, board, frame);
    expect(zoomed).toEqual({ zoom: 2, x: -400, y: -200 });

    const back = zoomViewport(zoomed, 0.5, { x: 0, y: 0 }, board, frame);
    expect(back).toEqual({ zoom: 1, x: 0, y: 0 });
  });

  it('spreads several tokens of the same cell so that none hides another', () => {
    expect(tokenSlots(1)).toEqual([{ offset: { x: 0, y: 0 }, scale: 1 }]);
    const slots = tokenSlots(3);
    expect(slots).toHaveLength(3);
    expect(new Set(slots.map(({ offset }) => `${offset.x},${offset.y}`)).size).toBe(3);
    for (const { offset, scale } of slots) {
      expect(scale).toBe(0.5);
      expect(Math.abs(offset.x)).toBeLessThan(CELL_SIZE / 2);
      expect(Math.abs(offset.y)).toBeLessThan(CELL_SIZE / 2);
    }
  });

  it('outlines an area by the edges that only one of its cells has', () => {
    const block = [
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 0, row: 1 },
      { col: 1, row: 1 },
    ];
    expect(outlineSegments('square', block)).toHaveLength(8);
    expect(outlineSegments('square', [{ col: 3, row: 3 }])).toHaveLength(4);
    expect(
      outlineSegments('hex', [
        { col: 0, row: 0 },
        { col: 1, row: 0 },
      ]),
    ).toHaveLength(10);
    expect(
      outlineSegments('hex', [
        { col: 0, row: 0 },
        { col: 0, row: 1 },
      ]),
    ).toHaveLength(10);
  });

  it('finds the cell under a dropped token, and nothing outside of the board', () => {
    expect(cellAtPoint('square', 10, 8, { x: 2.5 * CELL_SIZE, y: 3.2 * CELL_SIZE })).toEqual({
      col: 2,
      row: 3,
    });
    expect(cellAtPoint('square', 10, 8, { x: -1, y: 10 })).toBeNull();
    expect(cellAtPoint('square', 10, 8, { x: 10 * CELL_SIZE, y: 10 })).toBeNull();

    for (const [col, row] of [
      [0, 0],
      [3, 1],
      [4, 2],
      [2, 5],
    ] as const) {
      expect(cellAtPoint('hex', 6, 6, cellCenter('hex', col, row))).toEqual({ col, row });
    }
    const odd = cellCenter('hex', 3, 1);
    expect(cellAtPoint('hex', 6, 6, { x: odd.x + CELL_SIZE * 0.4, y: odd.y })).toEqual({
      col: 3,
      row: 1,
    });
    expect(cellAtPoint('hex', 6, 6, { x: -CELL_SIZE, y: -CELL_SIZE })).toBeNull();
  });

  it('lists every cell crossed by a fast stroke, once each and in order', () => {
    expect(
      cellsAlong('square', 10, 8, cellCenter('square', 1, 1), cellCenter('square', 5, 1)),
    ).toEqual([
      { col: 1, row: 1 },
      { col: 2, row: 1 },
      { col: 3, row: 1 },
      { col: 4, row: 1 },
      { col: 5, row: 1 },
    ]);
    expect(
      cellsAlong('square', 10, 8, cellCenter('square', 2, 2), cellCenter('square', 2, 2)),
    ).toEqual([{ col: 2, row: 2 }]);
  });

  it('keeps a stroke on the board, on square and hexagonal grids', () => {
    expect(
      cellsAlong('square', 3, 3, { x: -CELL_SIZE, y: CELL_SIZE / 2 }, cellCenter('square', 1, 0)),
    ).toEqual([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
    ]);
    const hexStroke = cellsAlong('hex', 6, 6, cellCenter('hex', 0, 2), cellCenter('hex', 4, 2));
    expect(hexStroke[0]).toEqual({ col: 0, row: 2 });
    expect(hexStroke.at(-1)).toEqual({ col: 4, row: 2 });
    expect(hexStroke).toHaveLength(5);
  });
});
