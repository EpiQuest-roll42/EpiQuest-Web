export type AreaShape = 'sphere' | 'cone' | 'line' | 'cube' | 'cylinder';

export interface AreaGrid {
  type: 'square' | 'hex';
  cols: number;
  rows: number;
  cellSizeMeters: number;
}

export interface AreaPoint {
  x: number;
  y: number;
}

export interface AreaDefinition {
  shape: AreaShape;
  sizeMeters: number;
  widthMeters?: number;
  origin: AreaPoint;
  directionDegrees?: number;
}

export interface AreaCell {
  col: number;
  row: number;
}

export type AreaCalculationErrorCode = 'invalid_input';

export class AreaCalculationError extends Error {
  constructor(
    readonly code: AreaCalculationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AreaCalculationError';
  }
}

const TOLERANCE = 1e-9;
const HEX_ROW_HEIGHT = Math.sqrt(3) / 2;

function isCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 1;
}

function assertValid(grid: AreaGrid, area: AreaDefinition): void {
  if (!isCount(grid.cols) || !isCount(grid.rows)) {
    throw new AreaCalculationError('invalid_input', 'The grid needs at least one column and row.');
  }
  if (!(Number.isFinite(grid.cellSizeMeters) && grid.cellSizeMeters > 0)) {
    throw new AreaCalculationError('invalid_input', 'The cell size must be a positive number.');
  }
  if (!(Number.isFinite(area.sizeMeters) && area.sizeMeters >= 0)) {
    throw new AreaCalculationError('invalid_input', 'The area size must be zero or more.');
  }
  if (
    area.widthMeters !== undefined &&
    !(Number.isFinite(area.widthMeters) && area.widthMeters > 0)
  ) {
    throw new AreaCalculationError('invalid_input', 'The line width must be a positive number.');
  }
  if (
    area.directionDegrees !== undefined &&
    !(
      Number.isFinite(area.directionDegrees) &&
      area.directionDegrees >= 0 &&
      area.directionDegrees < 360
    )
  ) {
    throw new AreaCalculationError('invalid_input', 'The direction must be from 0 to under 360.');
  }
  if (!Number.isFinite(area.origin.x) || !Number.isFinite(area.origin.y)) {
    throw new AreaCalculationError('invalid_input', 'The origin must be a finite point.');
  }
}

export function gridPointPosition(grid: Pick<AreaGrid, 'type'>, point: AreaPoint): AreaPoint {
  if (grid.type === 'square') {
    return point;
  }
  const shift = Math.floor(point.y) % 2 === 1 ? 0.5 : 0;
  return { x: point.x + shift, y: point.y * HEX_ROW_HEIGHT };
}

export function areaCells(grid: AreaGrid, area: AreaDefinition): AreaCell[] {
  assertValid(grid, area);
  const size = area.sizeMeters / grid.cellSizeMeters;
  const halfWidth = (area.widthMeters ?? grid.cellSizeMeters) / grid.cellSizeMeters / 2;
  const angle = ((area.directionDegrees ?? 0) * Math.PI) / 180;
  const direction = { x: Math.sin(angle), y: -Math.cos(angle) };
  const origin = gridPointPosition(grid, area.origin);
  const cells: AreaCell[] = [];

  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      const center = gridPointPosition(grid, { x: col + 0.5, y: row + 0.5 });
      const x = center.x - origin.x;
      const y = center.y - origin.y;
      const along = x * direction.x + y * direction.y;
      const across = Math.abs(x * direction.y - y * direction.x);
      const inside =
        area.shape === 'sphere' || area.shape === 'cylinder'
          ? Math.hypot(x, y) <= size + TOLERANCE
          : area.shape === 'cube'
            ? Math.max(Math.abs(x), Math.abs(y)) <= size / 2 + TOLERANCE
            : area.shape === 'line'
              ? along > TOLERANCE && along <= size + TOLERANCE && across <= halfWidth + TOLERANCE
              : along > TOLERANCE && along <= size + TOLERANCE && across <= along / 2 + TOLERANCE;
      if (inside) {
        cells.push({ col, row });
      }
    }
  }
  return cells;
}
