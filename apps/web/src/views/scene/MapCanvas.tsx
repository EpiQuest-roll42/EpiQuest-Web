import type { Context } from 'konva/lib/Context';
import type { KonvaEventObject, Node } from 'konva/lib/Node';
import { Maximize, MoreHorizontal, ZoomIn, ZoomOut } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { Circle, Group, Layer, Line, Rect, Shape, Stage, Text } from 'react-konva';
import { Button } from '../../components/Button';
import { Token } from '../../components/Token';
import { tokenInitials } from '../../components/tokenLabels';
import {
  decorLabel,
  type PlayerMapCell,
  type PlayerMapTokenViewState,
  type PlayerMapViewState,
} from '../../viewModels/sceneMap';
import type { TokenCommand, TokenMenuView } from '../../viewModels/tokenMenu';
import {
  boardSize,
  CELL_SIZE,
  cellAtPoint,
  cellsAlong,
  cellCenter,
  cellPolygon,
  clampViewport,
  FIT_VIEWPORT,
  fitScale,
  MAX_ZOOM,
  MIN_ZOOM,
  outlineSegments,
  tokenSlots,
  vertexPoint,
  ZOOM_STEP,
  zoomViewport,
  type MapGridType,
  type MapPoint,
  type MapSize,
  type MapViewport,
} from './mapGeometry';
import { useMapPalette, type MapPalette } from './mapPalette';
import { TokenMenu } from './TokenMenu';
import { playerTokenProps } from './tokenProps';

export interface MapCell {
  col: number;
  row: number;
}

export interface MapInteraction {
  selectedTokenId: string | null;
  onSelectToken: (tokenId: string) => void;
  menuFor?: (tokenId: string) => TokenMenuView | null;
  onCommand?: (command: TokenCommand) => void;
  canDrag: (tokenId: string) => boolean;
  describeMove: (tokenId: string, cell: MapCell) => string;
  onMoveToken: (tokenId: string, cell: MapCell) => Promise<boolean>;
  error: string | null;
}

const MOVE_INSTRUCTIONS =
  'Glissez un pion pour le déplacer, ou cliquez-le puis cliquez sa case d’arrivée, ou appuyez sur Entrée sur un pion : les flèches visent une case, Entrée confirme, Échap annule. Clic droit, appui long, touche Menu ou Maj+F10 sur un pion : ses actions.';

const AIM_KEYS: Readonly<Record<string, MapCell>> = {
  ArrowUp: { col: 0, row: -1 },
  ArrowDown: { col: 0, row: 1 },
  ArrowLeft: { col: -1, row: 0 },
  ArrowRight: { col: 1, row: 0 },
};

export type MapFit = 'page' | 'screen';

export type MapCellMarkKind = 'template' | 'pending' | 'selected' | 'anchor' | 'focus';

export interface MapCellMark extends MapCell {
  kind: MapCellMarkKind;
}

export type MapPointerMarker =
  { kind: 'vertex'; at: MapPoint } | { kind: 'edge'; from: MapPoint; to: MapPoint };

export interface MapPointerFeedback {
  marker: MapPointerMarker;
  segment: { from: MapPoint; to: MapPoint; label: string } | null;
}

export interface MapEditingPointer {
  active: boolean;
  feedback: (point: MapPoint) => MapPointerFeedback;
  onPress: (point: MapPoint) => void;
  onRelease: (point: MapPoint) => void;
  onCancel: () => void;
}

export interface MapEditingStroke {
  onStart: (cell: MapCell) => void;
  onEnter: (cell: MapCell) => void;
  onEnd: () => void;
}

export interface MapEditing {
  marks: readonly MapCellMark[];
  onCellClick: (cell: MapCell) => void;
  pointer?: MapEditingPointer;
  stroke?: MapEditingStroke;
}

export interface MapCanvasProps {
  map: PlayerMapViewState;
  label: string;
  interaction?: MapInteraction;
  editing?: MapEditing;
  fit?: MapFit;
}

interface DragPreview {
  tokenId: string;
  cell: MapCell;
  label: string;
}

interface OpenMenu {
  tokenId: string;
  invoker: HTMLElement | null;
}

const TOKEN_FONT = 'Inter Variable, system-ui, sans-serif';
const LONG_PRESS_MS = 550;
const MENU_GAP = 8;

export function MapCanvas({ map, label, interaction, editing, fit = 'page' }: MapCanvasProps) {
  const palette = useMapPalette();
  const [frame, setFrame] = useState<MapSize>({ width: 0, height: 0 });
  const [viewport, setViewport] = useState<MapViewport>(FIT_VIEWPORT);
  const [preview, setPreview] = useState<DragPreview | null>(null);
  const [dropped, setDropped] = useState<{ tokenId: string; cell: MapCell } | null>(null);
  const [openMenu, setOpenMenu] = useState<OpenMenu | null>(null);
  const [focusedTokenId, setFocusedTokenId] = useState<string | null>(null);
  const [aim, setAim] = useState<{ tokenId: string; cell: MapCell } | null>(null);
  const [hover, setHover] = useState<MapPoint | null>(null);
  const tokenRows = useRef(new Map<string, HTMLLIElement>());
  const strokeRef = useRef<{ last: MapPoint; cell: MapCell } | null>(null);
  const longPress = useRef<ReturnType<typeof setTimeout> | null>(null);
  const board = useMemo(
    () => boardSize(map.gridType, map.cols, map.rows),
    [map.gridType, map.cols, map.rows],
  );
  const frameRef = useElementSize(setFrame);
  const view = clampViewport(viewport, board, frame);
  const scale = fitScale(board, frame) * view.zoom;
  const frameCenter = { x: frame.width / 2, y: frame.height / 2 };
  const placedTokens = map.cells.flatMap((cell) => {
    const slots = tokenSlots(cell.tokens.length);
    return cell.tokens.map((token, index) => ({
      token,
      cell,
      slot: slots[index] ?? { offset: { x: 0, y: 0 }, scale: 1 },
    }));
  });
  const menu = openMenu === null ? null : (interaction?.menuFor?.(openMenu.tokenId) ?? null);
  const aimPreview =
    aim === null || interaction === undefined
      ? null
      : { ...aim, label: interaction.describeMove(aim.tokenId, aim.cell) };
  const shownPreview = preview ?? aimPreview;
  const pointer = editing?.pointer;
  const cellStroke = editing?.stroke;
  const pointerFeedback = pointer === undefined || hover === null ? null : pointer.feedback(hover);
  const pointerActive = pointer?.active === true;
  const cancelPointer = pointer?.onCancel;

  useEffect(() => {
    if (!pointerActive || cancelPointer === undefined) {
      return;
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        cancelPointer();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [pointerActive, cancelPointer]);

  function zoomBy(factor: number, focus: MapPoint) {
    setViewport((current) =>
      zoomViewport(clampViewport(current, board, frame), factor, focus, board, frame),
    );
  }

  function handleWheel(event: KonvaEventObject<WheelEvent>) {
    if (!event.evt.ctrlKey && !event.evt.metaKey) {
      return;
    }
    event.evt.preventDefault();
    const pointer = event.target.getStage()?.getPointerPosition() ?? frameCenter;
    zoomBy(event.evt.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, pointer);
  }

  function handleStageDragEnd(event: KonvaEventObject<DragEvent>) {
    const stage = event.target.getStage();
    if (stage === null || event.target !== stage) {
      return;
    }
    setViewport(clampViewport({ zoom: view.zoom, x: stage.x(), y: stage.y() }, board, frame));
  }

  function boardPointOf(event: KonvaEventObject<PointerEvent>): MapPoint | null {
    return event.target.getStage()?.getRelativePointerPosition() ?? null;
  }

  function gridPointOf(event: KonvaEventObject<PointerEvent>): MapPoint | null {
    const point = boardPointOf(event);
    return point === null ? null : { x: point.x / CELL_SIZE, y: point.y / CELL_SIZE };
  }

  function startStroke(event: KonvaEventObject<PointerEvent>) {
    const point = boardPointOf(event);
    const cell = point === null ? null : cellAtPoint(map.gridType, map.cols, map.rows, point);
    if (cellStroke === undefined || point === null || cell === null) {
      return;
    }
    strokeRef.current = { last: point, cell };
    cellStroke.onStart(cell);
  }

  function continueStroke(event: KonvaEventObject<PointerEvent>) {
    const current = strokeRef.current;
    const point = boardPointOf(event);
    if (cellStroke === undefined || current === null || point === null) {
      return;
    }
    let cell = current.cell;
    for (const crossed of cellsAlong(map.gridType, map.cols, map.rows, current.last, point)) {
      if (crossed.col !== cell.col || crossed.row !== cell.row) {
        cell = crossed;
        cellStroke.onEnter(crossed);
      }
    }
    strokeRef.current = { last: point, cell };
  }

  function endStroke() {
    if (strokeRef.current === null) {
      return;
    }
    strokeRef.current = null;
    cellStroke?.onEnd();
  }

  function handlePointerDown(event: KonvaEventObject<PointerEvent>) {
    if (event.evt.button !== 0) {
      return;
    }
    startStroke(event);
    const point = gridPointOf(event);
    if (pointer === undefined || point === null) {
      return;
    }
    setHover(point);
    pointer.onPress(point);
  }

  function handlePointerMove(event: KonvaEventObject<PointerEvent>) {
    continueStroke(event);
    const point = gridPointOf(event);
    if (pointer !== undefined && point !== null) {
      setHover(point);
    }
  }

  function handlePointerUp(event: KonvaEventObject<PointerEvent>) {
    if (event.evt.button !== 0) {
      return;
    }
    endStroke();
    const point = gridPointOf(event);
    if (pointer === undefined || point === null) {
      return;
    }
    pointer.onRelease(point);
  }

  function handleCellPick(event: KonvaEventObject<MouseEvent | TouchEvent | PointerEvent>) {
    const stage = event.target.getStage();
    const point = stage?.getRelativePointerPosition();
    if (point === undefined || point === null) {
      return;
    }
    const cell = cellAtPoint(map.gridType, map.cols, map.rows, point);
    if (cell === null) {
      return;
    }
    if (editing !== undefined) {
      if (editing.pointer === undefined && editing.stroke === undefined) {
        editing.onCellClick(cell);
      }
      return;
    }
    const tokenId = interaction?.selectedTokenId ?? null;
    if (event.target === stage && tokenId !== null && interaction?.canDrag(tokenId) === true) {
      confirmAim({ tokenId, cell });
    }
  }

  function tokenButton(tokenId: string): HTMLElement | null {
    return tokenRows.current.get(tokenId)?.querySelector<HTMLElement>('button') ?? null;
  }

  function showMenu(tokenId: string, invoker: HTMLElement | null) {
    interaction?.onSelectToken(tokenId);
    setOpenMenu({ tokenId, invoker: invoker ?? tokenButton(tokenId) });
  }

  const closeMenu = useCallback(
    (returnFocus: boolean) => {
      setOpenMenu(null);
      if (returnFocus) {
        openMenu?.invoker?.focus({ preventScroll: true });
      }
    },
    [openMenu],
  );

  function cancelLongPress() {
    if (longPress.current !== null) {
      clearTimeout(longPress.current);
      longPress.current = null;
    }
  }

  function cellUnder(node: Node): MapCell | null {
    return cellAtPoint(map.gridType, map.cols, map.rows, { x: node.x(), y: node.y() });
  }

  function tokenEvents(tokenId: string, origin: MapPoint) {
    if (interaction === undefined) {
      return {};
    }
    return {
      draggable: interaction.canDrag(tokenId),
      onClick: () => interaction.onSelectToken(tokenId),
      onTap: () => interaction.onSelectToken(tokenId),
      onContextMenu: (event: KonvaEventObject<MouseEvent>) => {
        event.evt.preventDefault();
        event.cancelBubble = true;
        if (interaction.menuFor !== undefined) {
          showMenu(tokenId, null);
        }
      },
      onTouchStart: (event: KonvaEventObject<TouchEvent>) => {
        cancelLongPress();
        if (interaction.menuFor === undefined) {
          return;
        }
        const node = event.currentTarget;
        longPress.current = setTimeout(() => {
          node.stopDrag();
          node.position(origin);
          setPreview(null);
          showMenu(tokenId, null);
        }, LONG_PRESS_MS);
      },
      onTouchEnd: cancelLongPress,
      onMouseEnter: (event: KonvaEventObject<MouseEvent>) => {
        const container = event.target.getStage()?.container();
        if (container !== undefined) container.style.cursor = 'grab';
      },
      onMouseLeave: (event: KonvaEventObject<MouseEvent>) => {
        const container = event.target.getStage()?.container();
        if (container !== undefined) container.style.cursor = '';
      },
      onDragStart: () => {
        interaction.onSelectToken(tokenId);
        setOpenMenu(null);
        setAim(null);
      },
      onDragMove: (event: KonvaEventObject<DragEvent>) => {
        const distance = Math.hypot(event.target.x() - origin.x, event.target.y() - origin.y);
        if (distance > CELL_SIZE * 0.2) {
          cancelLongPress();
        }
        const cell = cellUnder(event.target);
        setPreview(
          cell === null ? null : { tokenId, cell, label: interaction.describeMove(tokenId, cell) },
        );
      },
      onDragEnd: (event: KonvaEventObject<DragEvent>) => {
        cancelLongPress();
        const cell = cellUnder(event.target);
        event.target.position(origin);
        setPreview(null);
        if (cell === null) {
          return;
        }
        setDropped({ tokenId, cell });
        void interaction.onMoveToken(tokenId, cell).finally(() => setDropped(null));
      },
    };
  }

  function confirmAim(target: { tokenId: string; cell: MapCell }) {
    setAim(null);
    if (interaction === undefined) {
      return;
    }
    setDropped(target);
    void interaction.onMoveToken(target.tokenId, target.cell).finally(() => setDropped(null));
  }

  function handleAimKey(event: KeyboardEvent<HTMLLIElement>, tokenId: string): boolean {
    if (interaction === undefined || event.altKey || event.ctrlKey || event.metaKey) {
      return false;
    }
    const step = AIM_KEYS[event.key];
    if (aim?.tokenId === tokenId) {
      if (step !== undefined) {
        setAim({
          tokenId,
          cell: {
            col: Math.min(map.cols - 1, Math.max(0, aim.cell.col + step.col)),
            row: Math.min(map.rows - 1, Math.max(0, aim.cell.row + step.row)),
          },
        });
        return true;
      }
      if (event.key === 'Enter') {
        confirmAim(aim);
        return true;
      }
      if (event.key === 'Escape') {
        setAim(null);
        return true;
      }
      return false;
    }
    const placed = placedTokens.find(({ token }) => token.tokenId === tokenId);
    if (event.key !== 'Enter' || placed === undefined || !interaction.canDrag(tokenId)) {
      return false;
    }
    interaction.onSelectToken(tokenId);
    setOpenMenu(null);
    setAim({ tokenId, cell: { col: placed.cell.col, row: placed.cell.row } });
    return true;
  }

  function handleTokenKeyDown(event: KeyboardEvent<HTMLLIElement>, tokenId: string) {
    if (handleAimKey(event, tokenId)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (
      interaction?.menuFor !== undefined &&
      (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))
    ) {
      event.preventDefault();
      showMenu(tokenId, event.target instanceof HTMLElement ? event.target : null);
    }
  }

  function menuPosition(tokenId: string): CSSProperties {
    const placed = placedTokens.find(({ token }) => token.tokenId === tokenId);
    if (placed === undefined) {
      return { left: 0, top: 0 };
    }
    const center = cellCenter(map.gridType, placed.cell.col, placed.cell.row);
    const x = view.x + (center.x + placed.slot.offset.x) * scale;
    const y = view.y + (center.y + placed.slot.offset.y) * scale;
    const offset = (CELL_SIZE / 2) * scale + MENU_GAP;
    return {
      ...(x > frame.width / 2 ? { right: frame.width - x + offset } : { left: x + offset }),
      ...(y > frame.height / 2 ? { bottom: frame.height - y } : { top: y }),
    };
  }

  const cellsByVisibility = groupCells(map.cells);
  const areaCells = map.cells.filter((cell) => cell.areas.length > 0);
  const highlighted = new Set(
    [interaction?.selectedTokenId, focusedTokenId].filter((id): id is string => id != null),
  );

  return (
    <div className="map-canvas">
      <div className="map-canvas__toolbar" role="group" aria-label="Zoom de la carte">
        <Button
          variant="ghost"
          icon={ZoomOut}
          label="Dézoomer"
          disabled={view.zoom <= MIN_ZOOM}
          onClick={() => zoomBy(1 / ZOOM_STEP, frameCenter)}
        />
        <span className="map-canvas__zoom">{Math.round(view.zoom * 100)} %</span>
        <Button
          variant="ghost"
          icon={ZoomIn}
          label="Zoomer"
          disabled={view.zoom >= MAX_ZOOM}
          onClick={() => zoomBy(ZOOM_STEP, frameCenter)}
        />
        <Button
          variant="ghost"
          icon={Maximize}
          label="Ajuster la carte"
          disabled={view.zoom <= MIN_ZOOM}
          onClick={() => setViewport(FIT_VIEWPORT)}
        />
      </div>
      <div
        className="map-canvas__viewport"
        style={{
          width:
            fit === 'screen'
              ? `min(100%, calc((100dvh - 14rem) * ${board.width / board.height}))`
              : `min(100%, 72rem, ${(70 * board.width) / board.height}vh)`,
          aspectRatio: `${board.width} / ${board.height}`,
          cursor: editing === undefined ? undefined : 'crosshair',
        }}
      >
        <div ref={frameRef} className="player-map__board" role="img" aria-label={label}>
          {frame.width > 0 && frame.height > 0 ? (
            <div aria-hidden="true">
              <Stage
                width={frame.width}
                height={frame.height}
                scaleX={scale}
                scaleY={scale}
                x={view.x}
                y={view.y}
                draggable={
                  view.zoom > MIN_ZOOM && pointer === undefined && cellStroke === undefined
                }
                dragBoundFunc={(position) =>
                  clampViewport({ zoom: view.zoom, ...position }, board, frame)
                }
                onDragEnd={handleStageDragEnd}
                onWheel={handleWheel}
                onContextMenu={(event) => {
                  event.evt.preventDefault();
                  if (pointerActive) {
                    cancelPointer?.();
                  }
                }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={() => {
                  setHover(null);
                  endStroke();
                }}
                onClick={(event) => {
                  if (event.evt.button === 0) {
                    handleCellPick(event);
                  }
                }}
                onTap={handleCellPick}
              >
                <Layer listening={false}>
                  <CellsShape
                    cells={cellsByVisibility.visible}
                    gridType={map.gridType}
                    fill={palette.cellVisible}
                    line={palette.gridLine}
                  />
                  <CellsShape
                    cells={cellsByVisibility.explored}
                    gridType={map.gridType}
                    fill={palette.cellExplored}
                    line={palette.gridLine}
                    hatch={{ color: palette.hatchExplored, alpha: 0.12, direction: 'down' }}
                  />
                  <CellsShape
                    cells={cellsByVisibility.hidden}
                    gridType={map.gridType}
                    fill={palette.cellHidden}
                    line={palette.gridLine}
                    hatch={{ color: palette.hatchHidden, alpha: 0.3, direction: 'up' }}
                  />
                  <AreasShape cells={areaCells} gridType={map.gridType} color={palette.area} />
                  {map.cells.flatMap((cell) =>
                    cell.decor.map((kind, index) => (
                      <DecorMark
                        key={`decor-${cell.col}-${cell.row}-${kind}-${index}`}
                        center={cellCenter(map.gridType, cell.col, cell.row)}
                        palette={palette}
                        letter={editing === undefined ? null : decorLetter(kind)}
                      />
                    )),
                  )}
                  {map.gridType === 'square'
                    ? map.walls.map((wall, index) => (
                        <Line
                          key={`wall-${index}`}
                          points={segmentPoints(wall.from, wall.to)}
                          stroke={palette.wall}
                          strokeWidth={CELL_SIZE * 0.1}
                          lineCap="round"
                        />
                      ))
                    : null}
                  {map.gridType === 'square'
                    ? map.doors.map((door, index) => (
                        <Line
                          key={`door-${index}`}
                          points={segmentPoints(door.from, door.to)}
                          stroke={palette.door}
                          strokeWidth={CELL_SIZE * 0.16}
                          lineCap="round"
                          dash={door.state === 'open' ? [CELL_SIZE * 0.08, CELL_SIZE * 0.16] : []}
                        />
                      ))
                    : null}
                  {editing === undefined
                    ? null
                    : editing.marks.map((mark) => (
                        <CellMark
                          key={`mark-${mark.kind}-${mark.col}-${mark.row}`}
                          mark={mark}
                          gridType={map.gridType}
                          palette={palette}
                        />
                      ))}
                  {shownPreview === null ? null : (
                    <MovePreview preview={shownPreview} gridType={map.gridType} palette={palette} />
                  )}
                  {pointerFeedback === null ? null : (
                    <PointerFeedback feedback={pointerFeedback} palette={palette} />
                  )}
                </Layer>
                <Layer listening={interaction !== undefined}>
                  {placedTokens.map(({ token, cell, slot }) => {
                    const isDropped = dropped?.tokenId === token.tokenId;
                    const target = isDropped ? dropped.cell : cell;
                    const center = cellCenter(map.gridType, target.col, target.row);
                    const tokenSlot = isDropped ? { offset: { x: 0, y: 0 }, scale: 1 } : slot;
                    const origin = {
                      x: center.x + tokenSlot.offset.x,
                      y: center.y + tokenSlot.offset.y,
                    };
                    return (
                      <MapToken
                        key={token.tokenId}
                        token={token}
                        position={origin}
                        scale={tokenSlot.scale}
                        palette={palette}
                        highlighted={highlighted.has(token.tokenId)}
                        events={tokenEvents(token.tokenId, origin)}
                      />
                    );
                  })}
                </Layer>
              </Stage>
            </div>
          ) : null}
        </div>
        {menu === null || openMenu === null ? null : (
          <TokenMenu
            menu={menu}
            position={menuPosition(openMenu.tokenId)}
            onClose={closeMenu}
            onCommand={(command) => {
              closeMenu(true);
              interaction?.onCommand?.(command);
            }}
          />
        )}
      </div>
      {interaction === undefined ? null : (
        <div className="map-canvas__tokens">
          <p className="note">{MOVE_INSTRUCTIONS}</p>
          <p className="map-canvas__aim" aria-live="polite">
            {aimPreview === null
              ? ''
              : `Case visée : ${aimPreview.label}. Entrée pour déplacer, Échap pour annuler.`}
          </p>
          {interaction.error === null ? null : (
            <p className="field__error" role="alert">
              {interaction.error}
            </p>
          )}
          <ul className="map-canvas__token-list" aria-label="Pions de la carte">
            {placedTokens.map(({ token }) => {
              const props = playerTokenProps(token);
              return (
                <li
                  key={token.tokenId}
                  ref={(element) => {
                    if (element === null) {
                      tokenRows.current.delete(token.tokenId);
                    } else {
                      tokenRows.current.set(token.tokenId, element);
                    }
                  }}
                  className="map-canvas__token"
                  onKeyDown={(event) => handleTokenKeyDown(event, token.tokenId)}
                  onFocus={() => setFocusedTokenId(token.tokenId)}
                  onBlur={() => {
                    setFocusedTokenId(null);
                    setAim(null);
                  }}
                >
                  <Token
                    {...props}
                    selected={interaction.selectedTokenId === token.tokenId}
                    onSelect={() => interaction.onSelectToken(token.tokenId)}
                  />
                  {interaction.menuFor === undefined ? null : (
                    <Button
                      variant="ghost"
                      icon={MoreHorizontal}
                      label={`Actions sur ${props.name}`}
                      aria-haspopup="menu"
                      aria-expanded={openMenu?.tokenId === token.tokenId}
                      onClick={(event) => showMenu(token.tokenId, event.currentTarget)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function MovePreview({
  preview,
  gridType,
  palette,
}: {
  preview: DragPreview;
  gridType: MapGridType;
  palette: MapPalette;
}) {
  const polygon = cellPolygon(gridType, preview.cell.col, preview.cell.row);
  const center = cellCenter(gridType, preview.cell.col, preview.cell.row);
  return (
    <Group>
      <Line
        points={polygon.flatMap(({ x, y }) => [x, y])}
        closed
        stroke={palette.tokenRing}
        strokeWidth={3}
        dash={[6, 4]}
      />
      <PreviewLabel
        anchor={{ x: center.x, y: center.y - CELL_SIZE / 2 - 4 }}
        text={preview.label}
        palette={palette}
      />
    </Group>
  );
}

function PreviewLabel({
  anchor,
  text,
  palette,
}: {
  anchor: MapPoint;
  text: string;
  palette: MapPalette;
}) {
  const width = Math.max(CELL_SIZE * 2.4, text.length * CELL_SIZE * 0.13);
  const height = CELL_SIZE * 0.42;
  return (
    <Group x={anchor.x - width / 2} y={anchor.y - height}>
      <Rect width={width} height={height} cornerRadius={4} fill={palette.tokenRing} />
      <Text
        width={width}
        height={height}
        text={text}
        align="center"
        verticalAlign="middle"
        fontFamily={TOKEN_FONT}
        fontSize={CELL_SIZE * 0.24}
        fill={palette.cellVisible}
      />
    </Group>
  );
}

function PointerFeedback({
  feedback,
  palette,
}: {
  feedback: MapPointerFeedback;
  palette: MapPalette;
}) {
  const { marker, segment } = feedback;
  return (
    <Group>
      {segment === null ? null : (
        <Line
          points={segmentPoints(segment.from, segment.to)}
          stroke={palette.wall}
          strokeWidth={CELL_SIZE * 0.1}
          lineCap="round"
          dash={[CELL_SIZE * 0.2, CELL_SIZE * 0.12]}
          opacity={0.7}
        />
      )}
      {marker.kind === 'vertex' ? (
        <Circle
          {...vertexPoint(marker.at)}
          radius={CELL_SIZE * 0.14}
          fill={palette.cellVisible}
          stroke={palette.tokenRing}
          strokeWidth={3}
        />
      ) : (
        <Group>
          <Line
            points={segmentPoints(marker.from, marker.to)}
            stroke={palette.cellVisible}
            strokeWidth={CELL_SIZE * 0.24}
            lineCap="round"
          />
          <Line
            points={segmentPoints(marker.from, marker.to)}
            stroke={palette.tokenRing}
            strokeWidth={CELL_SIZE * 0.12}
            lineCap="round"
            dash={[6, 4]}
          />
        </Group>
      )}
      {segment === null ? null : (
        <PreviewLabel
          anchor={{
            x: vertexPoint(segment.to).x,
            y: vertexPoint(segment.to).y - CELL_SIZE * 0.2,
          }}
          text={segment.label}
          palette={palette}
        />
      )}
    </Group>
  );
}

function useElementSize(onResize: (size: MapSize) => void) {
  const observer = useRef<ResizeObserver | null>(null);
  return useCallback(
    (element: HTMLDivElement | null) => {
      observer.current?.disconnect();
      observer.current = null;
      if (element === null || typeof ResizeObserver === 'undefined') {
        return;
      }
      observer.current = new ResizeObserver(([entry]) => {
        if (entry !== undefined) {
          onResize({
            width: Math.floor(entry.contentRect.width),
            height: Math.floor(entry.contentRect.height),
          });
        }
      });
      observer.current.observe(element);
    },
    [onResize],
  );
}

function groupCells(cells: readonly PlayerMapCell[]) {
  const groups: Record<PlayerMapCell['visibility'], PlayerMapCell[]> = {
    visible: [],
    explored: [],
    hidden: [],
  };
  for (const cell of cells) {
    groups[cell.visibility].push(cell);
  }
  return groups;
}

function segmentPoints(from: MapPoint, to: MapPoint): number[] {
  const start = vertexPoint(from);
  const end = vertexPoint(to);
  return [start.x, start.y, end.x, end.y];
}

function tracePolygon(context: Context, points: readonly MapPoint[]) {
  const [first, ...rest] = points;
  if (first === undefined) {
    return;
  }
  context.moveTo(first.x, first.y);
  for (const point of rest) {
    context.lineTo(point.x, point.y);
  }
  context.closePath();
}

interface Hatch {
  color: string;
  alpha: number;
  direction: 'up' | 'down';
}

const hatchTiles = new Map<string, HTMLCanvasElement | null>();

function hatchTile({ color, alpha, direction }: Hatch): HTMLCanvasElement | null {
  const key = `${color}|${alpha}|${direction}`;
  const cached = hatchTiles.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const size = 8;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const context = tile.getContext('2d');
  if (context === null) {
    hatchTiles.set(key, null);
    return null;
  }
  context.globalAlpha = alpha;
  context.strokeStyle = color;
  context.lineWidth = 1.5;
  context.beginPath();
  const lines =
    direction === 'down'
      ? [
          [-size, 0, size, 2 * size],
          [0, 0, size, size],
          [0, -size, 2 * size, size],
        ]
      : [
          [0, size, size, 0],
          [-size, size, size, -size],
          [0, 2 * size, 2 * size, 0],
        ];
  for (const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] of lines) {
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
  }
  context.stroke();
  hatchTiles.set(key, tile);
  return tile;
}

function CellsShape({
  cells,
  gridType,
  fill,
  line,
  hatch,
}: {
  cells: readonly PlayerMapCell[];
  gridType: MapGridType;
  fill: string;
  line: string;
  hatch?: Hatch;
}) {
  if (cells.length === 0) {
    return null;
  }
  return (
    <Shape
      listening={false}
      sceneFunc={(context) => {
        context.beginPath();
        for (const cell of cells) {
          tracePolygon(context, cellPolygon(gridType, cell.col, cell.row));
        }
        context.setAttr('fillStyle', fill);
        context.fill();
        const tile = hatch === undefined ? null : hatchTile(hatch);
        const pattern = tile === null ? null : context.createPattern(tile, 'repeat');
        if (pattern !== null) {
          context.setAttr('fillStyle', pattern);
          context.fill();
        }
        context.setAttr('strokeStyle', line);
        context.setAttr('lineWidth', 1);
        context.stroke();
      }}
    />
  );
}

function AreasShape({
  cells,
  gridType,
  color,
}: {
  cells: readonly PlayerMapCell[];
  gridType: MapGridType;
  color: string;
}) {
  const areas = new Map<string, PlayerMapCell[]>();
  for (const cell of cells) {
    for (const name of cell.areas) {
      areas.set(name, [...(areas.get(name) ?? []), cell]);
    }
  }
  if (areas.size === 0) {
    return null;
  }
  return (
    <Shape
      listening={false}
      sceneFunc={(context) => {
        for (const areaCells of areas.values()) {
          context.beginPath();
          for (const cell of areaCells) {
            tracePolygon(context, cellPolygon(gridType, cell.col, cell.row));
          }
          context.setAttr('globalAlpha', 0.12);
          context.setAttr('fillStyle', color);
          context.fill();
          context.setAttr('globalAlpha', 1);
          context.beginPath();
          for (const [start, end] of outlineSegments(gridType, areaCells)) {
            context.moveTo(start.x, start.y);
            context.lineTo(end.x, end.y);
          }
          context.setLineDash([CELL_SIZE * 0.16, CELL_SIZE * 0.1]);
          context.setAttr('strokeStyle', color);
          context.setAttr('lineWidth', 3);
          context.setAttr('lineCap', 'round');
          context.stroke();
          context.setLineDash([]);
        }
      }}
    />
  );
}

function decorLetter(kind: string): string {
  return decorLabel(kind).charAt(0).toLocaleUpperCase('fr');
}

function DecorMark({
  center,
  palette,
  letter = null,
}: {
  center: MapPoint;
  palette: MapPalette;
  letter?: string | null;
}) {
  const radius = CELL_SIZE * (letter === null ? 0.1 : 0.16);
  const x = center.x - CELL_SIZE * 0.26;
  const y = center.y - CELL_SIZE * 0.26;
  return (
    <Group>
      <Circle
        x={x}
        y={y}
        radius={radius}
        fill={palette.decor}
        stroke={palette.decorRing}
        strokeWidth={2}
      />
      {letter === null ? null : (
        <Text
          x={x - radius}
          y={y - radius}
          width={radius * 2}
          height={radius * 2}
          text={letter}
          align="center"
          verticalAlign="middle"
          fontFamily={TOKEN_FONT}
          fontStyle="bold"
          fontSize={radius * 1.2}
          fill={palette.decorRing}
        />
      )}
    </Group>
  );
}

function CellMark({
  mark,
  gridType,
  palette,
}: {
  mark: MapCellMark;
  gridType: MapGridType;
  palette: MapPalette;
}) {
  const points = cellPolygon(gridType, mark.col, mark.row).flatMap(({ x, y }) => [x, y]);
  const center = cellCenter(gridType, mark.col, mark.row);
  switch (mark.kind) {
    case 'template':
      return (
        <Line
          points={points}
          closed
          fill={palette.door}
          opacity={0.22}
          stroke={palette.door}
          strokeWidth={2}
          dash={[3, 5]}
        />
      );
    case 'pending':
      return <Line points={points} closed fill={palette.door} opacity={0.4} />;
    case 'selected':
      return (
        <Line points={points} closed stroke={palette.tokenRing} strokeWidth={4} dash={[10, 6]} />
      );
    case 'anchor': {
      const size = CELL_SIZE * 0.18;
      return (
        <Line
          points={[
            center.x,
            center.y - size,
            center.x + size,
            center.y,
            center.x,
            center.y + size,
            center.x - size,
            center.y,
          ]}
          closed
          fill={palette.door}
          stroke={palette.decorRing}
          strokeWidth={2}
        />
      );
    }
    case 'focus':
      return (
        <Group>
          <Line points={points} closed stroke={palette.cellVisible} strokeWidth={10} />
          <Line points={points} closed stroke={palette.tokenRing} strokeWidth={5} />
        </Group>
      );
  }
}

function tokenHealth(token: PlayerMapTokenViewState): 'unharmed' | 'wounded' | 'down' {
  if (token.kind === 'creature') {
    return token.healthState;
  }
  if (token.hitPoints.current <= 0) {
    return 'down';
  }
  return token.hitPoints.current < token.hitPoints.max ? 'wounded' : 'unharmed';
}

function MapToken({
  token,
  position,
  scale,
  palette,
  highlighted,
  events,
}: {
  token: PlayerMapTokenViewState;
  position: MapPoint;
  scale: number;
  palette: MapPalette;
  highlighted: boolean;
  events: Partial<ComponentProps<typeof Group>>;
}) {
  const slot = { scale };
  const size = CELL_SIZE * 0.72 * slot.scale;
  const half = size / 2;
  const health = tokenHealth(token);
  const isAlly = token.kind === 'character';
  const fill = isAlly ? palette.ally : palette.enemy;
  const hidden = token.kind === 'creature' && token.hidden === true;
  const ring = half + CELL_SIZE * 0.08 * slot.scale;

  return (
    <Group x={position.x} y={position.y} opacity={health === 'down' ? 0.6 : 1} {...events}>
      {highlighted ? (
        <Circle
          radius={ring + CELL_SIZE * 0.06 * slot.scale}
          stroke={palette.tokenRing}
          strokeWidth={3}
        />
      ) : null}
      {hidden ? (
        <Rect
          x={-ring}
          y={-ring}
          width={ring * 2}
          height={ring * 2}
          cornerRadius={ring * 0.3}
          stroke={palette.tokenRing}
          strokeWidth={2}
          dash={[4, 3]}
        />
      ) : null}
      {isAlly ? (
        <Circle radius={half} fill={fill} />
      ) : (
        <Rect
          x={-half}
          y={-half}
          width={size}
          height={size}
          cornerRadius={size * 0.15}
          fill={fill}
        />
      )}
      <Text
        x={-half}
        y={-half}
        width={size}
        height={size}
        text={tokenInitials(token.name)}
        align="center"
        verticalAlign="middle"
        fontFamily={TOKEN_FONT}
        fontStyle="bold"
        fontSize={size * 0.38}
        fill={palette.tokenText}
      />
      {health === 'wounded' ? (
        <Circle
          x={half * 0.75}
          y={half * 0.75}
          radius={size * 0.14}
          fill={palette.wounded}
          stroke={palette.tokenText}
          strokeWidth={1.5}
        />
      ) : null}
      {health === 'down' ? (
        <Line
          points={[-half, -half, half, half, 0, 0, half, -half, -half, half]}
          stroke={palette.tokenRing}
          strokeWidth={CELL_SIZE * 0.06 * slot.scale}
          lineCap="round"
        />
      ) : null}
    </Group>
  );
}
