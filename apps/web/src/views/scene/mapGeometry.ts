export type MapGridType = 'square' | 'hex';

export interface MapPoint {
  x: number;
  y: number;
}

export interface MapSize {
  width: number;
  height: number;
}

export interface MapViewport {
  zoom: number;
  x: number;
  y: number;
}

export const CELL_SIZE = 48;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
export const ZOOM_STEP = 1.25;
export const FIT_VIEWPORT: MapViewport = { zoom: 1, x: 0, y: 0 };

const HEX_ROW_HEIGHT = Math.sqrt(3) / 2;
const HEX_HEIGHT = 2 / Math.sqrt(3);

export function boardSize(gridType: MapGridType, cols: number, rows: number): MapSize {
  if (gridType === 'square') {
    return { width: cols * CELL_SIZE, height: rows * CELL_SIZE };
  }
  return {
    width: (cols + (rows > 1 ? 0.5 : 0)) * CELL_SIZE,
    height: ((rows - 1) * HEX_ROW_HEIGHT + HEX_HEIGHT) * CELL_SIZE,
  };
}

export function cellCenter(gridType: MapGridType, col: number, row: number): MapPoint {
  if (gridType === 'square') {
    return { x: (col + 0.5) * CELL_SIZE, y: (row + 0.5) * CELL_SIZE };
  }
  const shift = row % 2 === 1 ? 0.5 : 0;
  return {
    x: (col + 0.5 + shift) * CELL_SIZE,
    y: (row * HEX_ROW_HEIGHT + HEX_HEIGHT / 2) * CELL_SIZE,
  };
}

export function cellPolygon(gridType: MapGridType, col: number, row: number): MapPoint[] {
  if (gridType === 'square') {
    const left = col * CELL_SIZE;
    const top = row * CELL_SIZE;
    return [
      { x: left, y: top },
      { x: left + CELL_SIZE, y: top },
      { x: left + CELL_SIZE, y: top + CELL_SIZE },
      { x: left, y: top + CELL_SIZE },
    ];
  }
  const center = cellCenter(gridType, col, row);
  const radius = (HEX_HEIGHT / 2) * CELL_SIZE;
  return Array.from({ length: 6 }, (_, corner) => {
    const angle = (Math.PI / 180) * (60 * corner - 90);
    return {
      x: center.x + radius * Math.cos(angle),
      y: center.y + radius * Math.sin(angle),
    };
  });
}

export function vertexPoint(point: MapPoint): MapPoint {
  return { x: point.x * CELL_SIZE, y: point.y * CELL_SIZE };
}

export function fitScale(board: MapSize, frame: MapSize): number {
  if (board.width <= 0 || board.height <= 0 || frame.width <= 0 || frame.height <= 0) {
    return 1;
  }
  return Math.min(frame.width / board.width, frame.height / board.height);
}

export function clampViewport(viewport: MapViewport, board: MapSize, frame: MapSize): MapViewport {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, viewport.zoom));
  const scale = fitScale(board, frame) * zoom;
  const clampAxis = (position: number, boardLength: number, frameLength: number) => {
    const overflow = frameLength - boardLength * scale;
    return overflow >= 0 ? overflow / 2 : Math.min(0, Math.max(overflow, position));
  };
  return {
    zoom,
    x: clampAxis(viewport.x, board.width, frame.width),
    y: clampAxis(viewport.y, board.height, frame.height),
  };
}

export function zoomViewport(
  viewport: MapViewport,
  factor: number,
  focus: MapPoint,
  board: MapSize,
  frame: MapSize,
): MapViewport {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, viewport.zoom * factor));
  const ratio = zoom / viewport.zoom;
  return clampViewport(
    {
      zoom,
      x: focus.x - (focus.x - viewport.x) * ratio,
      y: focus.y - (focus.y - viewport.y) * ratio,
    },
    board,
    frame,
  );
}

export function tokenSlots(count: number): { offset: MapPoint; scale: number }[] {
  if (count <= 1) {
    return [{ offset: { x: 0, y: 0 }, scale: 1 }];
  }
  const perRow = Math.ceil(Math.sqrt(count));
  const scale = 1 / perRow;
  return Array.from({ length: count }, (_, index) => {
    const col = index % perRow;
    const row = Math.floor(index / perRow);
    const rows = Math.ceil(count / perRow);
    return {
      offset: {
        x: (col - (perRow - 1) / 2) * scale * CELL_SIZE,
        y: (row - (rows - 1) / 2) * scale * CELL_SIZE,
      },
      scale,
    };
  });
}

export function outlineSegments(
  gridType: MapGridType,
  cells: readonly { col: number; row: number }[],
): [MapPoint, MapPoint][] {
  const edges = new Map<string, { segment: [MapPoint, MapPoint]; count: number }>();
  const pointKey = ({ x, y }: MapPoint) => `${Math.round(x * 100)},${Math.round(y * 100)}`;
  for (const { col, row } of cells) {
    const polygon = cellPolygon(gridType, col, row);
    polygon.forEach((start, index) => {
      const end = polygon[(index + 1) % polygon.length] ?? start;
      const key = [pointKey(start), pointKey(end)].sort().join('|');
      const edge = edges.get(key);
      if (edge === undefined) {
        edges.set(key, { segment: [start, end], count: 1 });
      } else {
        edge.count += 1;
      }
    });
  }
  return [...edges.values()].filter(({ count }) => count === 1).map(({ segment }) => segment);
}

export function cellAtPoint(
  gridType: MapGridType,
  cols: number,
  rows: number,
  point: MapPoint,
): { col: number; row: number } | null {
  const inside = (col: number, row: number) => col >= 0 && col < cols && row >= 0 && row < rows;
  if (gridType === 'square') {
    const col = Math.floor(point.x / CELL_SIZE);
    const row = Math.floor(point.y / CELL_SIZE);
    return inside(col, row) ? { col, row } : null;
  }
  const estimatedRow = Math.round((point.y / CELL_SIZE - HEX_HEIGHT / 2) / HEX_ROW_HEIGHT);
  let best: { col: number; row: number; distance: number } | null = null;
  for (let row = estimatedRow - 1; row <= estimatedRow + 1; row += 1) {
    const shift = row % 2 === 1 ? 0.5 : 0;
    const estimatedCol = Math.round(point.x / CELL_SIZE - 0.5 - shift);
    for (let col = estimatedCol - 1; col <= estimatedCol + 1; col += 1) {
      if (!inside(col, row)) {
        continue;
      }
      const center = cellCenter(gridType, col, row);
      const distance = Math.hypot(center.x - point.x, center.y - point.y);
      if (best === null || distance < best.distance) {
        best = { col, row, distance };
      }
    }
  }
  if (best === null || best.distance > (HEX_HEIGHT / 2) * CELL_SIZE) {
    return null;
  }
  return { col: best.col, row: best.row };
}

export function cellsAlong(
  gridType: MapGridType,
  cols: number,
  rows: number,
  from: MapPoint,
  to: MapPoint,
): { col: number; row: number }[] {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (CELL_SIZE / 4)));
  const cells: { col: number; row: number }[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const cell = cellAtPoint(gridType, cols, rows, {
      x: from.x + ((to.x - from.x) * step) / steps,
      y: from.y + ((to.y - from.y) * step) / steps,
    });
    const last = cells.at(-1);
    if (cell !== null && (last === undefined || last.col !== cell.col || last.row !== cell.row)) {
      cells.push(cell);
    }
  }
  return cells;
}
