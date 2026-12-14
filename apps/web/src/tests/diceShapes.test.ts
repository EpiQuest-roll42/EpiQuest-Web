import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { dieRestDirection, dieSolid } from '../components/dice/diceShapes';
import { DIE_FACE_COUNTS, type DieShape } from '../viewModels/diceThrow';

const SHAPES = Object.keys(DIE_FACE_COUNTS) as DieShape[];

describe('dice shapes', () => {
  it.each(SHAPES)('builds a %s with as many faces as the die', (shape) => {
    expect(dieSolid(shape).faces).toHaveLength(DIE_FACE_COUNTS[shape]);
  });

  it.each(SHAPES)('turns every face of a %s outward, with flat corners', (shape) => {
    for (const face of dieSolid(shape).faces) {
      expect(face.normal.length()).toBeCloseTo(1);
      expect(face.normal.dot(face.centroid)).toBeGreaterThan(0);
      for (const corner of face.corners) {
        expect(new Vector3().subVectors(corner, face.centroid).dot(face.normal)).toBeCloseTo(0);
      }
      expect(face.up.dot(face.normal)).toBeCloseTo(0);
    }
  });

  it('builds the d10 from ten kites', () => {
    expect(dieSolid('d10').faces.every(({ corners }) => corners.length === 4)).toBe(true);
  });

  it('reads a d4 on its top corner and the other dice on their top face', () => {
    const d4 = dieSolid('d4');
    const d20 = dieSolid('d20');

    expect(d4.labelledCorners).toBe(true);
    expect(dieRestDirection(d4, 2).dot(d4.vertices[2]!.clone().normalize())).toBeCloseTo(1);
    expect(dieRestDirection(d20, 5).dot(d20.faces[5]!.normal)).toBeCloseTo(1);
  });
});
