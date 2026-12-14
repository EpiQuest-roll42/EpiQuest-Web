import { Vector3 } from 'three';
import type { DieShape } from './diceTypes';

export interface DieFace {
  normal: Vector3;
  centroid: Vector3;
  corners: Vector3[];
  cornerIndices: number[];
  up: Vector3;
  radius: number;
}

export interface DieSolid {
  shape: DieShape;
  vertices: Vector3[];
  faces: DieFace[];
  labelledCorners: boolean;
}

const PLANE_TOLERANCE = 1e-6;
const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;

export function itemAt<T>(list: readonly T[], index: number): T {
  const item = list[index];
  if (item === undefined) {
    throw new RangeError(`Index ${index} hors de la liste (${list.length} éléments).`);
  }
  return item;
}

function allSigns(x: number, y: number, z: number): Vector3[] {
  const result: Vector3[] = [];
  for (const signX of x === 0 ? [1] : [1, -1]) {
    for (const signY of y === 0 ? [1] : [1, -1]) {
      for (const signZ of z === 0 ? [1] : [1, -1]) {
        result.push(new Vector3(signX * x, signY * y, signZ * z));
      }
    }
  }
  return result;
}

function trapezohedronVertices(): Vector3[] {
  const apexHeight = 1;
  const cos36 = Math.cos(Math.PI / 5);
  const ringHeight = (apexHeight * (1 - cos36)) / (1 + cos36);
  const ring = Array.from({ length: 10 }, (_, index) => {
    const angle = (index * Math.PI) / 5;
    const height = index % 2 === 0 ? ringHeight : -ringHeight;
    return new Vector3(Math.cos(angle), height, Math.sin(angle));
  });
  return [new Vector3(0, apexHeight, 0), new Vector3(0, -apexHeight, 0), ...ring];
}

const VERTEX_SOURCES: Record<DieShape, () => Vector3[]> = {
  d4: () => [
    new Vector3(1, 1, 1),
    new Vector3(1, -1, -1),
    new Vector3(-1, 1, -1),
    new Vector3(-1, -1, 1),
  ],
  d6: () => allSigns(1, 1, 1),
  d8: () => [...allSigns(1, 0, 0), ...allSigns(0, 1, 0), ...allSigns(0, 0, 1)],
  d10: trapezohedronVertices,
  d12: () => [
    ...allSigns(1, 1, 1),
    ...allSigns(0, 1 / GOLDEN_RATIO, GOLDEN_RATIO),
    ...allSigns(1 / GOLDEN_RATIO, GOLDEN_RATIO, 0),
    ...allSigns(GOLDEN_RATIO, 0, 1 / GOLDEN_RATIO),
  ],
  d20: () => [
    ...allSigns(0, 1, GOLDEN_RATIO),
    ...allSigns(1, GOLDEN_RATIO, 0),
    ...allSigns(GOLDEN_RATIO, 0, 1),
  ],
};

const SOLID_SCALES: Record<DieShape, number> = {
  d4: 1.25,
  d6: 0.95,
  d8: 1.05,
  d10: 1.05,
  d12: 1.05,
  d20: 1.1,
};

function hullFaces(vertices: readonly Vector3[]): number[][] {
  const faces = new Map<string, number[]>();
  vertices.forEach((first, i) => {
    vertices.forEach((second, j) => {
      vertices.forEach((third, k) => {
        if (!(i < j && j < k)) {
          return;
        }
        const normal = new Vector3().crossVectors(
          new Vector3().subVectors(second, first),
          new Vector3().subVectors(third, first),
        );
        if (normal.lengthSq() < PLANE_TOLERANCE) {
          return;
        }
        normal.normalize();
        const offset = normal.dot(first);
        const distances = vertices.map((vertex) => normal.dot(vertex) - offset);
        const above = distances.some((distance) => distance > PLANE_TOLERANCE);
        const below = distances.some((distance) => distance < -PLANE_TOLERANCE);
        if (above && below) {
          return;
        }
        const onPlane = distances.flatMap((distance, index) =>
          Math.abs(distance) <= PLANE_TOLERANCE ? [index] : [],
        );
        faces.set(onPlane.join(','), onPlane);
      });
    });
  });
  return Array.from(faces.values());
}

function faceUp(shape: DieShape, corners: Vector3[], centroid: Vector3, normal: Vector3): Vector3 {
  const first = itemAt(corners, 0);
  if (shape === 'd6') {
    return new Vector3()
      .addVectors(first, itemAt(corners, 1))
      .multiplyScalar(0.5)
      .sub(centroid)
      .normalize();
  }
  if (shape === 'd10') {
    const apex = corners.reduce((best, corner) =>
      Math.abs(corner.y) > Math.abs(best.y) ? corner : best,
    );
    return new Vector3().subVectors(apex, centroid).projectOnPlane(normal).normalize();
  }
  return new Vector3().subVectors(first, centroid).normalize();
}

function buildFace(vertices: readonly Vector3[], indices: number[], shape: DieShape): DieFace {
  const points = indices.map((index) => itemAt(vertices, index));
  const centroid = points
    .reduce((sum, point) => sum.add(point), new Vector3())
    .divideScalar(points.length);
  const first = itemAt(points, 0);
  const normal = new Vector3()
    .crossVectors(
      new Vector3().subVectors(itemAt(points, 1), first),
      new Vector3().subVectors(itemAt(points, 2), first),
    )
    .normalize();
  if (normal.dot(centroid) < 0) {
    normal.negate();
  }
  const reference = new Vector3().subVectors(first, centroid).normalize();
  const side = new Vector3().crossVectors(normal, reference);
  const angleOf = (point: Vector3) => {
    const offset = new Vector3().subVectors(point, centroid);
    return Math.atan2(offset.dot(side), offset.dot(reference));
  };
  const cornerIndices = [...indices].sort(
    (a, b) => angleOf(itemAt(vertices, a)) - angleOf(itemAt(vertices, b)),
  );
  const corners = cornerIndices.map((index) => itemAt(vertices, index));
  const radius = Math.max(...corners.map((corner) => corner.distanceTo(centroid)));
  return {
    normal,
    centroid,
    corners,
    cornerIndices,
    up: faceUp(shape, corners, centroid, normal),
    radius,
  };
}

const solids = new Map<DieShape, DieSolid>();

export function dieSolid(shape: DieShape): DieSolid {
  const cached = solids.get(shape);
  if (cached !== undefined) {
    return cached;
  }
  const raw = VERTEX_SOURCES[shape]();
  const circumradius = Math.max(...raw.map((vertex) => vertex.length()));
  const vertices = raw.map((vertex) =>
    vertex.clone().multiplyScalar(SOLID_SCALES[shape] / circumradius),
  );
  const faces = hullFaces(vertices).map((indices) => buildFace(vertices, indices, shape));
  const solid = { shape, vertices, faces, labelledCorners: shape === 'd4' };
  solids.set(shape, solid);
  return solid;
}

export function dieRestDirection(solid: DieSolid, resultIndex: number): Vector3 {
  return solid.labelledCorners
    ? itemAt(solid.vertices, resultIndex).clone().normalize()
    : itemAt(solid.faces, resultIndex).normal.clone();
}
