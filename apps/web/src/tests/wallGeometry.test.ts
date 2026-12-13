import { describe, expect, it } from 'vitest';
import {
  cutWalls,
  nearestEdge,
  nearestVertex,
  segmentCells,
  segmentLabel,
  snapToAxis,
} from '../viewModels/mapEditor';

describe('wall geometry', () => {
  it('snaps a point to the nearest corner of the grid, inside the board', () => {
    expect(nearestVertex({ x: 2.4, y: 3.6 }, 10, 8)).toEqual({ x: 2, y: 4 });
    expect(nearestVertex({ x: 2.5, y: 0.2 }, 10, 8)).toEqual({ x: 3, y: 0 });
    expect(nearestVertex({ x: -1.2, y: 9.7 }, 10, 8)).toEqual({ x: 0, y: 8 });
    expect(nearestVertex({ x: 12, y: -3 }, 10, 8)).toEqual({ x: 10, y: 0 });
  });

  it('finds the edge of one cell nearest to a point', () => {
    expect(nearestEdge({ x: 2.5, y: 3.1 }, 10, 8)).toEqual({
      from: { x: 2, y: 3 },
      to: { x: 3, y: 3 },
    });
    expect(nearestEdge({ x: 4.9, y: 1.5 }, 10, 8)).toEqual({
      from: { x: 5, y: 1 },
      to: { x: 5, y: 2 },
    });
    expect(segmentLabel(nearestEdge({ x: 2.5, y: 3.1 }, 10, 8))).toBe('de C3 à C3, côté sud');
  });

  it('keeps the edge on the board at its borders and corners', () => {
    expect(nearestEdge({ x: 10, y: 3.5 }, 10, 8)).toEqual({
      from: { x: 10, y: 3 },
      to: { x: 10, y: 4 },
    });
    expect(nearestEdge({ x: 9.6, y: 8.2 }, 10, 8)).toEqual({
      from: { x: 9, y: 8 },
      to: { x: 10, y: 8 },
    });
    expect(nearestEdge({ x: -2, y: -2 }, 10, 8)).toEqual({
      from: { x: 0, y: 0 },
      to: { x: 1, y: 0 },
    });
  });

  it('aligns a traced wall on its main direction', () => {
    expect(snapToAxis({ x: 2, y: 2 }, { x: 6, y: 3 })).toEqual({ x: 6, y: 2 });
    expect(snapToAxis({ x: 2, y: 2 }, { x: 1, y: 7 })).toEqual({ x: 2, y: 7 });
    expect(snapToAxis({ x: 2, y: 2 }, { x: 4, y: 4 })).toEqual({ x: 4, y: 2 });
    expect(snapToAxis({ x: 2, y: 2 }, { x: 2, y: 2 })).toEqual({ x: 2, y: 2 });
  });

  it('measures a straight segment in cells', () => {
    expect(segmentCells({ from: { x: 6, y: 2 }, to: { x: 2, y: 2 } })).toBe(4);
    expect(segmentCells({ from: { x: 3, y: 1 }, to: { x: 3, y: 4 } })).toBe(3);
  });

  it('cuts a wall around a door, and keeps the wall id on the first piece', () => {
    const walls = [
      { id: 'w1', from: { x: 2, y: 3 }, to: { x: 7, y: 3 } },
      { from: { x: 0, y: 0 }, to: { x: 0, y: 5 } },
    ];
    expect(cutWalls(walls, { from: { x: 4, y: 3 }, to: { x: 5, y: 3 } })).toEqual({
      cut: true,
      walls: [
        { id: 'w1', from: { x: 2, y: 3 }, to: { x: 4, y: 3 } },
        { from: { x: 5, y: 3 }, to: { x: 7, y: 3 } },
        { from: { x: 0, y: 0 }, to: { x: 0, y: 5 } },
      ],
    });
  });

  it('shortens a wall when the door is at one end, and removes a wall of one cell', () => {
    const wall = { id: 'w1', from: { x: 3, y: 5 }, to: { x: 3, y: 1 } };
    expect(cutWalls([wall], { from: { x: 3, y: 1 }, to: { x: 3, y: 2 } }).walls).toEqual([
      { id: 'w1', from: { x: 3, y: 2 }, to: { x: 3, y: 5 } },
    ]);
    expect(cutWalls([wall], { from: { x: 3, y: 4 }, to: { x: 3, y: 5 } }).walls).toEqual([
      { id: 'w1', from: { x: 3, y: 1 }, to: { x: 3, y: 4 } },
    ]);
    expect(
      cutWalls([{ from: { x: 1, y: 1 }, to: { x: 2, y: 1 } }], {
        from: { x: 2, y: 1 },
        to: { x: 1, y: 1 },
      }),
    ).toEqual({ cut: true, walls: [] });
  });

  it('leaves the walls alone when the door is not on one of them', () => {
    const walls = [{ from: { x: 2, y: 3 }, to: { x: 7, y: 3 } }];
    expect(cutWalls(walls, { from: { x: 4, y: 4 }, to: { x: 5, y: 4 } })).toEqual({
      cut: false,
      walls,
    });
    expect(cutWalls(walls, { from: { x: 4, y: 3 }, to: { x: 4, y: 4 } }).cut).toBe(false);
    expect(cutWalls(walls, { from: { x: 7, y: 3 }, to: { x: 8, y: 3 } }).cut).toBe(false);
  });
});
