import type { Cell, CellSet } from '../api/schema';

interface GridSize {
  cols: number;
  rows: number;
}

function byteCount(grid: GridSize): number {
  return Math.ceil((grid.cols * grid.rows) / 8);
}

export function encodeCellSet(bytes: Uint8Array): CellSet {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return { encoding: 'bitset', data: btoa(binary) };
}

export function decodeCellSet(cellSet: CellSet): Uint8Array {
  return Uint8Array.from(atob(cellSet.data), (character) => character.charCodeAt(0));
}

export function emptyCellSet(grid: GridSize): CellSet {
  return encodeCellSet(new Uint8Array(byteCount(grid)));
}

export function fullCellSet(grid: GridSize): CellSet {
  const bytes = new Uint8Array(byteCount(grid)).fill(0xff);
  const remainingBits = (grid.cols * grid.rows) % 8;
  if (remainingBits > 0) {
    bytes[bytes.length - 1] = (0xff << (8 - remainingBits)) & 0xff;
  }
  return encodeCellSet(bytes);
}

export function cellSetForCells(grid: GridSize, cells: readonly Cell[]): CellSet {
  const bytes = new Uint8Array(byteCount(grid));
  for (const cell of cells) {
    const index = cell.row * grid.cols + cell.col;
    const byteIndex = Math.floor(index / 8);
    bytes[byteIndex] = (bytes[byteIndex] ?? 0) | (1 << (7 - (index % 8)));
  }
  return encodeCellSet(bytes);
}

function combineCellSets(
  grid: GridSize,
  left: CellSet,
  right: CellSet,
  combine: (leftByte: number, rightByte: number) => number,
): CellSet {
  const leftBytes = decodeCellSet(left);
  const rightBytes = decodeCellSet(right);
  const result = new Uint8Array(byteCount(grid));
  for (let index = 0; index < result.length; index += 1) {
    result[index] = combine(leftBytes[index] ?? 0, rightBytes[index] ?? 0);
  }
  return encodeCellSet(result);
}

export function mergeCellSets(grid: GridSize, current: CellSet, additional: CellSet): CellSet {
  return combineCellSets(grid, current, additional, (left, right) => left | right);
}

export function subtractCellSets(grid: GridSize, minuend: CellSet, subtrahend: CellSet): CellSet {
  return combineCellSets(grid, minuend, subtrahend, (left, right) => left & ~right);
}
