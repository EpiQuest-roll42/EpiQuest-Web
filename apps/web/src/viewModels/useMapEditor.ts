import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement, useRouteStatus } from '../app/routeStatusHooks';
import type {
  AreaInput,
  AreaSpec,
  CreateMapTemplateInput,
  Cell,
  DecorInput,
  DoorInput,
  DoorState,
  MapGeometryInput,
  MapGmView,
  MapTemplateGm,
  TokenGm,
  UpdateMapTemplateInput,
  WallInput,
} from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { errorCode } from './campaignMembership';
import { campaignPreparationPath } from './campaignPaths';
import {
  cellDistance,
  cellName,
  EDGE_SIDE_LABELS,
  edgeSegment,
  cutWalls,
  encodeCells,
  formatMeters,
  nearestEdge,
  nearestVertex,
  segmentCells,
  segmentLabel,
  sidesTouching,
  snapToAxis,
  TEMPLATE_SHAPE_LABELS,
  templateLabel,
  type EdgeSide,
  type GridPoint,
  type Segment,
} from './mapEditor';
import {
  decodeCellSet,
  DECOR_LABELS,
  decorLabel,
  toGmMapView,
  type PlayerMapViewState,
} from './sceneMap';
import { noticeFrom } from './navigationNotice';
import { tableKeys } from './tableQueries';
import { GRID_TYPE_LABELS } from './useMapList';
import { useMapCharacters } from './useMapCharacters';

export const MAP_LOAD_ERROR = 'La carte n’a pas pu être chargée. Réessayez.';
export const MAP_NOT_FOUND = 'Cette carte n’existe pas ou vous n’en êtes pas le MJ.';
export const MAP_SAVE_ERROR = 'La carte n’a pas pu être enregistrée. Réessayez.';
export const MAP_SAVE_CONFLICT =
  'La carte a changé ailleurs entre-temps. Rechargez-la : vos modifications non enregistrées seront perdues.';
export const MAP_SHOW_ERROR = 'La carte n’a pas pu être affichée aux joueurs. Réessayez.';
export const SEGMENT_NOT_ALIGNED =
  'Les deux cases doivent être sur la même ligne pour un côté nord ou sud, sur la même colonne pour un côté ouest ou est.';
export const AREA_NAME_REQUIRED = 'Donnez un nom à la zone.';
export const AREA_NAME_TOO_LONG = 'Le nom de la zone fait 60 caractères au plus.';
export const AREA_CELLS_REQUIRED = 'Choisissez au moins une case sur la carte.';
export const FOG_CELLS_REQUIRED = 'Choisissez au moins une case sur la carte.';
export const FOG_ERROR = 'Le brouillard n’a pas pu être modifié. Réessayez.';
export const TOKEN_MOVE_ERROR = 'Le pion n’a pas pu être déplacé. Réessayez.';
export const TOKEN_CELL_OCCUPIED = 'Cette case est déjà occupée par un autre pion.';
export const DOOR_ERROR = 'La porte n’a pas pu être modifiée. Réessayez.';
export const BACKGROUND_TOO_LARGE =
  'L’image est trop lourde : 10 Mo et 8 192 × 8 192 pixels au plus.';
export const BACKGROUND_UNSUPPORTED = 'Format refusé : envoyez une image PNG, JPEG ou WebP.';
export const TEMPLATE_SIZE_INVALID = 'Saisissez une taille en mètres, de plus de 0 à 150.';
export const TEMPLATE_WIDTH_INVALID = 'Saisissez une largeur en mètres, de plus de 0 à 30.';
export const TEMPLATE_DIRECTION_INVALID = 'Saisissez une direction en degrés, de 0 à 359.';
export const TEMPLATE_LABEL_TOO_LONG = 'Le nom du gabarit fait 60 caractères au plus.';
export const TEMPLATE_ERROR = 'Le gabarit n’a pas pu être modifié. Réessayez.';
export const BACKGROUND_ERROR = 'Le fond n’a pas pu être envoyé. Réessayez.';

export type MapTool =
  'select' | 'wall' | 'door' | 'area' | 'decor' | 'token' | 'fog' | 'template' | 'measure';

export type TemplateShape = AreaSpec['shape'];

const TOOLS: { value: MapTool; label: string; squareOnly: boolean; help: string }[] = [
  {
    value: 'select',
    label: 'Sélection',
    squareOnly: false,
    help: 'Choisissez une case pour voir et modifier ses éléments.',
  },
  {
    value: 'wall',
    label: 'Mur',
    squareOnly: true,
    help: 'Cliquez un coin de la grille, puis le coin suivant : chaque clic ajoute un mur. Glissez d’un coin à l’autre pour un seul mur. Échap, clic droit ou « Terminer le tracé » pour finir. Au clavier : choisissez le côté, puis la case de départ et la case d’arrivée.',
  },
  {
    value: 'door',
    label: 'Porte',
    squareOnly: true,
    help: 'Cliquez le bord entre deux cases pour y poser une porte ; sur un mur, la porte le coupe. Au clavier : choisissez le côté, puis la case de départ et la case d’arrivée.',
  },
  {
    value: 'area',
    label: 'Zone',
    squareOnly: false,
    help: 'Glissez sur les cases pour les ajouter à la sélection, ou cliquez-les une à une ; un glisser qui commence sur une case déjà choisie les retire. Nommez la zone puis ajoutez-la.',
  },
  {
    value: 'decor',
    label: 'Décor',
    squareOnly: false,
    help: 'Choisissez un décor et son calque, puis la case où le poser.',
  },
  {
    value: 'token',
    label: 'Pion',
    squareOnly: false,
    help: 'Glissez un pion sur sa case d’arrivée, ou cliquez le pion puis la case.',
  },
  {
    value: 'fog',
    label: 'Brouillard',
    squareOnly: false,
    help: 'Glissez sur les cases ou cliquez-les une à une ; un glisser qui commence sur une case déjà choisie les retire. Puis « Révéler » ou « Recacher ».',
  },
  {
    value: 'template',
    label: 'Gabarit',
    squareOnly: false,
    help: 'Réglez la forme et la taille, puis choisissez la case d’origine.',
  },
  {
    value: 'measure',
    label: 'Mesure',
    squareOnly: false,
    help: 'Glissez d’une case à une autre : la distance s’affiche en direct. Ou cliquez la case de départ puis la case d’arrivée.',
  },
];

export type LayerKey = 'background' | 'decor' | 'tokens' | 'gm';

const LAYERS: { key: LayerKey; label: string }[] = [
  { key: 'background', label: 'Fond' },
  { key: 'decor', label: 'Décor' },
  { key: 'tokens', label: 'Pions' },
  { key: 'gm', label: 'Calque MJ' },
];

export interface EditorCellDoor {
  side: EdgeSide;
  state: DoorState;
  secret: boolean;
}

export interface EditorCell {
  key: string;
  col: number;
  row: number;
  name: string;
  label: string;
  tokens: { id: string; name: string; hidden: boolean }[];
  decor: { name: string; gm: boolean }[];
  inArea: boolean;
  templates: string[];
  walls: EdgeSide[];
  doors: EditorCellDoor[];
  fog: 'visible' | 'explored' | 'hidden';
  pending: boolean;
  anchor: boolean;
  selected: boolean;
}

export interface TemplateSettings {
  shape: TemplateShape;
  setShape: (shape: TemplateShape) => void;
  shapeOptions: { value: TemplateShape; label: string }[];
  size: string;
  setSize: (size: string) => void;
  width: string;
  setWidth: (width: string) => void;
  direction: string;
  setDirection: (direction: string) => void;
  hasDirection: boolean;
  label: string;
  setLabel: (label: string) => void;
  isPublic: boolean;
  setPublic: (isPublic: boolean) => void;
  error: string | null;
  isPending: boolean;
  editingLabel: string | null;
  editRequest: number;
  saveEdit: () => void;
  cancelEdit: () => void;
}

export interface SelectionItem {
  id: string;
  label: string;
  door: { state: DoorState } | null;
  removable: boolean;
  editable: boolean;
}

export type EditorMarkKind = 'template' | 'pending' | 'selected' | 'anchor';

export interface EditorCellMark {
  col: number;
  row: number;
  kind: EditorMarkKind;
}

export interface EditorPointerFeedback {
  marker: { kind: 'vertex'; at: GridPoint } | { kind: 'edge'; from: GridPoint; to: GridPoint };
  segment: { from: GridPoint; to: GridPoint; label: string } | null;
}

export interface EditorPointer {
  active: boolean;
  feedback: (point: GridPoint) => EditorPointerFeedback;
  onPress: (point: GridPoint) => void;
  onRelease: (point: GridPoint) => void;
  onCancel: () => void;
}

export interface EditorStroke {
  onStart: (cell: Cell) => void;
  onEnter: (cell: Cell) => void;
  onEnd: () => void;
}

export interface MapEditorState {
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  backPath: string;
  name: string;
  gridLabel: string;
  isSquare: boolean;
  cols: number;
  rows: number;
  columnLabels: string[];
  cellRows: EditorCell[][];
  canvasMap: PlayerMapViewState | null;
  canvasMarks: EditorCellMark[];
  canvasPointer: EditorPointer | null;
  canvasStroke: EditorStroke | null;
  focusedKey: string;
  focusCell: (col: number, row: number) => void;
  activateCell: (col: number, row: number) => void;
  tools: { value: MapTool; label: string; disabled: boolean }[];
  tool: MapTool;
  setTool: (tool: MapTool) => void;
  toolHelp: string;
  hexNote: string | null;
  anchorName: string | null;
  cancelAnchor: () => void;
  side: EdgeSide;
  setSide: (side: EdgeSide) => void;
  sideOptions: { value: EdgeSide; label: string }[];
  wallChainActive: boolean;
  endWallChain: () => void;
  segmentError: string | null;
  doorSecret: boolean;
  setDoorSecret: (secret: boolean) => void;
  areaName: string;
  setAreaName: (name: string) => void;
  areaPublic: boolean;
  setAreaPublic: (isPublic: boolean) => void;
  areaError: string | null;
  addArea: () => void;
  pendingCount: number;
  clearPending: () => void;
  decorKind: string;
  setDecorKind: (kind: string) => void;
  decorOptions: { value: string; label: string }[];
  decorLayer: 'decor' | 'gm';
  setDecorLayer: (layer: 'decor' | 'gm') => void;
  tokenOptions: { value: string; label: string }[];
  movingTokenId: string;
  setMovingTokenId: (tokenId: string) => void;
  tokenError: string | null;
  applyFog: (action: 'reveal' | 'hide') => void;
  resetFog: () => void;
  revealAll: boolean;
  setRevealAll: (revealAll: boolean) => void;
  isFogPending: boolean;
  fogError: string | null;
  measurement: string | null;
  template: TemplateSettings;
  layers: { key: LayerKey; label: string; visible: boolean }[];
  toggleLayer: (key: LayerKey) => void;
  selectedName: string | null;
  selection: SelectionItem[];
  removeItem: (id: string) => void;
  editItem: (id: string) => void;
  toggleDoor: (id: string) => void;
  doorError: string | null;
  textView: {
    walls: string[];
    doors: string[];
    areas: string[];
    decor: string[];
    tokens: string[];
    templates: string[];
  };
  isDirty: boolean;
  save: () => void;
  isSaving: boolean;
  saveError: string | null;
  isConflict: boolean;
  reload: () => void;
  isActive: boolean;
  showToPlayers: () => void;
  isShowing: boolean;
  showError: string | null;
  hasBackground: boolean;
  uploadBackground: (file: File) => void;
  isUploading: boolean;
  backgroundError: string | null;
}

function geometryOf(map: MapGmView): MapGeometryInput {
  return {
    walls: map.walls.map(({ id, from, to }) => ({ id, from, to })),
    doors: map.doors.map(({ id, from, to, state, secret }) => ({ id, from, to, state, secret })),
    areas: map.areas.map(({ id, name, cells, public: isPublic }) => ({
      id,
      name,
      cells,
      public: isPublic,
    })),
    decor: map.decor.map(({ id, kind, cell, rotation, layer }) => ({
      id,
      kind,
      cell,
      rotation,
      layer,
    })),
  };
}

function sameCell(a: Cell, b: Cell): boolean {
  return a.col === b.col && a.row === b.row;
}

function sameVertex(a: GridPoint, b: GridPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

function sameSegment(a: Segment, b: Segment): boolean {
  return (
    (a.from.x === b.from.x && a.from.y === b.from.y && a.to.x === b.to.x && a.to.y === b.to.y) ||
    (a.from.x === b.to.x && a.from.y === b.to.y && a.to.x === b.from.x && a.to.y === b.from.y)
  );
}

function tokenName(token: TokenGm, characterNames: Map<string, { name: string }>): string {
  return token.kind === 'creature'
    ? token.displayName
    : (characterNames.get(token.characterId)?.name ?? 'Personnage');
}

const DOOR_STATE_LABELS: Record<DoorState, string> = { open: 'ouverte', closed: 'fermée' };

function withIds<Item extends { id?: string }>(
  items: readonly Item[],
  prefix: string,
): (Item & { id: string })[] {
  return items.map((item, index) => ({ ...item, id: item.id ?? `${prefix}-${index}` }));
}

export function useMapEditor(): MapEditorState {
  const { campaignId = '', mapId = '' } = useParams();
  const { maps, scenes } = useRepositories();
  const queryClient = useQueryClient();
  const location = useLocation();
  const announce = useRouteAnnouncement();
  useRouteStatus(noticeFrom(location.state));

  const [draft, setDraft] = useState<MapGeometryInput | null>(null);
  const [tool, setToolState] = useState<MapTool>('select');
  const [focused, setFocused] = useState<Cell>({ col: 0, row: 0 });
  const [selected, setSelected] = useState<Cell | null>(null);
  const [anchor, setAnchor] = useState<Cell | null>(null);
  const [pending, setPending] = useState<Set<number>>(new Set());
  const [side, setSide] = useState<EdgeSide>('north');
  const [wallStart, setWallStart] = useState<GridPoint | null>(null);
  const [pressedAt, setPressedAt] = useState<GridPoint | null>(null);
  const [dragStroke, setDragStroke] = useState<{ first: Cell; last: Cell } | null>(null);
  const [paintStroke, setPaintStroke] = useState<{
    mode: 'add' | 'remove';
    first: Cell;
    count: number;
  } | null>(null);
  const [segmentError, setSegmentError] = useState<string | null>(null);
  const [doorSecret, setDoorSecret] = useState(false);
  const [areaName, setAreaNameState] = useState('');
  const [areaPublic, setAreaPublic] = useState(true);
  const [areaError, setAreaError] = useState<string | null>(null);
  const [decorKind, setDecorKind] = useState(Object.keys(DECOR_LABELS)[0] ?? 'chest');
  const [decorLayer, setDecorLayer] = useState<'decor' | 'gm'>('decor');
  const [movingTokenId, setMovingTokenId] = useState('');
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [fogError, setFogError] = useState<string | null>(null);
  const [doorError, setDoorError] = useState<string | null>(null);
  const [measurement, setMeasurement] = useState<string | null>(null);
  const [templateDraft, setTemplateDraft] = useState({
    shape: 'sphere' as TemplateShape,
    size: '6',
    width: '1,5',
    direction: '0',
    label: '',
    isPublic: true,
  });
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [templateEditRequest, setTemplateEditRequest] = useState(0);
  const [hiddenLayers, setHiddenLayers] = useState<Set<LayerKey>>(new Set());

  const mapKey = tableKeys.map(campaignId, mapId);
  const mapQuery = useQuery({
    queryKey: mapKey,
    queryFn: () => maps.getMap(mapId),
  });
  const sceneQuery = useQuery({
    queryKey: tableKeys.scene(campaignId),
    queryFn: () => scenes.getScene(campaignId),
  });
  const map = mapQuery.data?.view === 'gm' ? mapQuery.data : null;
  const characterInfo = useMapCharacters(map);

  const patchMap = (change: (value: MapGmView) => MapGmView) => {
    queryClient.setQueryData<MapGmView>(mapKey, (value) =>
      value === undefined ? value : change(value),
    );
  };
  const refreshTable = () => {
    void queryClient.invalidateQueries({ queryKey: tableKeys.scene(campaignId) });
    void queryClient.invalidateQueries({ queryKey: tableKeys.maps(campaignId) });
  };

  const saveMutation = useMutation({
    mutationFn: (input: { geometry: MapGeometryInput; version: number }) =>
      maps.replaceMapGeometry(mapId, input.geometry, `"${input.version}"`),
    onSuccess: (saved) => {
      queryClient.setQueryData(mapKey, saved);
      setDraft(null);
      refreshTable();
      announce(`Carte enregistrée : ${saved.name}.`);
    },
  });
  const showMutation = useMutation({
    mutationFn: () => scenes.setActiveMap(campaignId, { mapId }),
    onSuccess: (scene) => {
      queryClient.setQueryData(tableKeys.scene(campaignId), scene);
      refreshTable();
      announce(`${scene.activeMap?.name ?? 'La carte'} est affichée aux joueurs.`);
    },
  });
  const fogMutation = useMutation({
    mutationFn: (input: Parameters<typeof maps.updateFog>[1]) => maps.updateFog(mapId, input),
    onSuccess: (fog, input) => {
      patchMap((value) => ({ ...value, fog }));
      setPending(new Set());
      setFogError(null);
      void queryClient.invalidateQueries({ queryKey: tableKeys.scene(campaignId) });
      announce(
        input.action === 'reset'
          ? 'Révélations et masquages manuels effacés.'
          : input.action === 'reveal'
            ? 'Cases révélées aux joueurs.'
            : 'Cases recachées aux joueurs.',
      );
    },
    onError: () => setFogError(FOG_ERROR),
  });
  const revealAllMutation = useMutation({
    mutationFn: (revealAll: boolean) => maps.updateMap(mapId, { revealAll }),
    onSuccess: (updated) => {
      patchMap((value) => ({ ...value, revealAll: updated.revealAll, fog: updated.fog }));
      setFogError(null);
      void queryClient.invalidateQueries({ queryKey: tableKeys.scene(campaignId) });
      announce(updated.revealAll ? 'Toute la carte est visible.' : 'Le brouillard est de retour.');
    },
    onError: () => setFogError(FOG_ERROR),
  });
  const tokenMutation = useMutation({
    mutationFn: (input: { tokenId: string; cell: Cell }) =>
      maps.updateMapToken(mapId, input.tokenId, { cell: input.cell }),
    onSuccess: (token) => {
      patchMap((value) => ({
        ...value,
        tokens: value.tokens.map((item) => (item.id === token.id ? token : item)),
      }));
      setTokenError(null);
      setMovingTokenId('');
      void queryClient.invalidateQueries({ queryKey: tableKeys.scene(campaignId) });
      void queryClient.invalidateQueries({ queryKey: tableKeys.journal(campaignId) });
      announce(`Pion déplacé en ${cellName(token.cell)}.`);
    },
    onError: (error) =>
      setTokenError(errorCode(error) === 'cell_occupied' ? TOKEN_CELL_OCCUPIED : TOKEN_MOVE_ERROR),
  });
  const templateMutation = useMutation({
    mutationFn: (
      input:
        | { kind: 'create'; value: CreateMapTemplateInput }
        | { kind: 'update'; id: string; value: UpdateMapTemplateInput }
        | { kind: 'delete'; id: string },
    ) =>
      input.kind === 'create'
        ? maps.createMapTemplate(mapId, input.value)
        : input.kind === 'update'
          ? maps.updateMapTemplate(mapId, input.id, input.value)
          : maps.deleteMapTemplate(mapId, input.id).then(() => null),
    onSuccess: (saved, input) => {
      patchMap((value) => ({
        ...value,
        templates:
          saved === null
            ? value.templates.filter(({ id }) => input.kind !== 'delete' || id !== input.id)
            : input.kind === 'update'
              ? value.templates.map((item) => (item.id === saved.id ? saved : item))
              : [...value.templates, saved],
      }));
      setTemplateError(null);
      if (input.kind !== 'create' && input.id === editingTemplateId) {
        setEditingTemplateId(null);
      }
      void queryClient.invalidateQueries({ queryKey: tableKeys.scene(campaignId) });
      announce(
        saved === null
          ? 'Gabarit retiré.'
          : `${templateLabel(saved.area, saved.label, decodeSafe(saved.affectedCells).size, saved.public)}, ${input.kind === 'update' ? 'modifié' : 'posé'}.`,
      );
    },
    onError: () => setTemplateError(TEMPLATE_ERROR),
  });
  const doorMutation = useMutation({
    mutationFn: (input: { doorId: string; state: DoorState }) =>
      maps.updateDoor(mapId, input.doorId, { state: input.state }),
    onSuccess: (door) => {
      patchMap((value) => ({
        ...value,
        doors: value.doors.map((item) => (item.id === door.id ? door : item)),
      }));
      setDraft((value) =>
        value === null
          ? value
          : {
              ...value,
              doors: value.doors.map((item) =>
                item.id === door.id ? { ...item, state: door.state } : item,
              ),
            },
      );
      setDoorError(null);
      void queryClient.invalidateQueries({ queryKey: tableKeys.scene(campaignId) });
      void queryClient.invalidateQueries({ queryKey: tableKeys.journal(campaignId) });
      announce(`Porte ${DOOR_STATE_LABELS[door.state]}.`);
    },
    onError: () => setDoorError(DOOR_ERROR),
  });
  const backgroundMutation = useMutation({
    mutationFn: (file: File) => maps.uploadMapBackground(mapId, file),
    onSuccess: (updated) => {
      patchMap((value) => ({ ...value, background: updated.background }));
      announce('Fond de carte enregistré.');
    },
  });

  const backPath = `${campaignPreparationPath(campaignId)}/carte`;
  const loadError = mapQuery.isError
    ? mapQuery.error instanceof ApiError &&
      (mapQuery.error.problem.status === 404 || mapQuery.error.problem.status === 403)
      ? MAP_NOT_FOUND
      : MAP_LOAD_ERROR
    : mapQuery.data !== undefined && map === null
      ? MAP_NOT_FOUND
      : null;

  const cols = map?.grid.cols ?? 0;
  const rows = map?.grid.rows ?? 0;
  const cellCount = cols * rows;
  const isSquare = map?.grid.type !== 'hex';
  const geometry: MapGeometryInput =
    draft ?? (map === null ? { walls: [], doors: [], areas: [], decor: [] } : geometryOf(map));
  const update = (change: (value: MapGeometryInput) => MapGeometryInput) =>
    setDraft(change(geometry));

  const isVisible = (key: LayerKey) => !hiddenLayers.has(key);
  const decodeSafe = (cellSet: Parameters<typeof decodeCellSet>[0]) => {
    try {
      return decodeCellSet(cellSet, cellCount);
    } catch {
      return new Set<number>();
    }
  };
  const visibleCells = map === null ? new Set<number>() : decodeSafe(map.fog.visible);
  const exploredCells = map === null ? new Set<number>() : decodeSafe(map.fog.explored);
  const areaCells = geometry.areas.map((area) => decodeSafe(area.cells));
  const tokens = map?.tokens ?? [];
  const templates = map?.templates ?? [];
  const templateCells = templates.map((template) => decodeSafe(template.affectedCells));
  const nameOf = (token: TokenGm) => tokenName(token, characterInfo);

  const cellIndex = (cell: Cell) => cell.row * cols + cell.col;
  const inGrid = (cell: Cell) =>
    cell.col >= 0 && cell.col < cols && cell.row >= 0 && cell.row < rows;

  const placeSegment = (segment: Segment, kind: 'wall' | 'door') => {
    const exists = (kind === 'wall' ? geometry.walls : geometry.doors).some((item) =>
      sameSegment(item, segment),
    );
    const cut = kind === 'door' && !exists && cutWalls(geometry.walls, segment).cut;
    if (!exists) {
      if (kind === 'wall') {
        const wall: WallInput = { from: segment.from, to: segment.to };
        update((value) => ({ ...value, walls: [...value.walls, wall] }));
      } else {
        const door: DoorInput = {
          from: segment.from,
          to: segment.to,
          state: 'closed',
          secret: doorSecret,
        };
        update((value) => ({
          ...value,
          walls: cutWalls(value.walls, segment).walls,
          doors: [...value.doors, door],
        }));
      }
    }
    announce(
      `${kind === 'wall' ? 'Mur' : doorSecret ? 'Porte secrète' : 'Porte'} ${exists ? 'déjà présent' : 'ajouté'} ${segmentLabel(segment)}${cut ? ', mur coupé' : ''}.`,
    );
  };

  const addSegment = (from: Cell, to: Cell, kind: 'wall' | 'door'): boolean => {
    const segment = edgeSegment(from, to, side);
    if (segment === null) {
      setSegmentError(SEGMENT_NOT_ALIGNED);
      return false;
    }
    setSegmentError(null);
    placeSegment(segment, kind);
    return true;
  };

  const endWallChain = () => {
    const wasActive = wallStart !== null || pressedAt !== null;
    setWallStart(null);
    setPressedAt(null);
    if (wasActive) {
      announce('Tracé du mur terminé.');
    }
  };

  const wallLabel = (segment: Segment) => {
    const length = segmentCells(segment);
    return `${length} case${length > 1 ? 's' : ''}, ${formatMeters(length, map?.grid.cellSizeMeters ?? 1.5)}`;
  };

  const releaseWall = (point: GridPoint) => {
    const vertex = nearestVertex(point, cols, rows);
    const start = pressedAt;
    setPressedAt(null);
    if (start !== null && !sameVertex(start, vertex)) {
      const end = snapToAxis(start, vertex);
      if (!sameVertex(start, end)) {
        placeSegment({ from: start, to: end }, 'wall');
      }
      setWallStart(null);
      return;
    }
    if (wallStart === null) {
      setWallStart(vertex);
      announce('Départ du mur choisi. Cliquez le coin suivant ; Échap pour finir.');
      return;
    }
    const end = snapToAxis(wallStart, vertex);
    if (sameVertex(wallStart, end)) {
      setWallStart(null);
      announce('Tracé du mur terminé.');
      return;
    }
    placeSegment({ from: wallStart, to: end }, 'wall');
    setWallStart(end);
  };

  const canvasPointer = ((): EditorPointer | null => {
    if (map === null || !isSquare || (tool !== 'wall' && tool !== 'door')) {
      return null;
    }
    if (tool === 'door') {
      return {
        active: false,
        feedback: (point) => {
          const edge = nearestEdge(point, cols, rows);
          return { marker: { kind: 'edge', from: edge.from, to: edge.to }, segment: null };
        },
        onPress: () => undefined,
        onRelease: (point) => placeSegment(nearestEdge(point, cols, rows), 'door'),
        onCancel: () => undefined,
      };
    }
    return {
      active: wallStart !== null || pressedAt !== null,
      feedback: (point) => {
        const vertex = nearestVertex(point, cols, rows);
        const start = pressedAt !== null && !sameVertex(pressedAt, vertex) ? pressedAt : wallStart;
        const end = start === null ? vertex : snapToAxis(start, vertex);
        return {
          marker: { kind: 'vertex', at: end },
          segment:
            start === null || sameVertex(start, end)
              ? null
              : { from: start, to: end, label: wallLabel({ from: start, to: end }) },
        };
      },
      onPress: (point) => setPressedAt(nearestVertex(point, cols, rows)),
      onRelease: releaseWall,
      onCancel: endWallChain,
    };
  })();

  const measureText = (from: Cell, to: Cell) => {
    const distance = map === null ? 0 : cellDistance(map.grid.type, from, to);
    return `De ${cellName(from)} à ${cellName(to)} : ${distance} case${distance > 1 ? 's' : ''}, soit ${formatMeters(distance, map?.grid.cellSizeMeters ?? 1.5)}.`;
  };

  const togglePending = (cell: Cell) => {
    const index = cellIndex(cell);
    const next = new Set(pending);
    if (next.has(index)) {
      next.delete(index);
    } else {
      next.add(index);
    }
    setPending(next);
    setAreaError(null);
    setFogError(null);
    announce(
      `${cellName(cell)} ${next.has(index) ? 'ajoutée à' : 'retirée de'} la sélection : ${next.size} case${next.size > 1 ? 's' : ''}.`,
    );
  };

  const paintCell = (cell: Cell, mode: 'add' | 'remove') => {
    const index = cellIndex(cell);
    setPending((current) => {
      const next = new Set(current);
      if (mode === 'add') {
        next.add(index);
      } else {
        next.delete(index);
      }
      return next;
    });
  };

  const paintCells: EditorStroke = {
    onStart: (cell) => {
      const mode = pending.has(cellIndex(cell)) ? 'remove' : 'add';
      setPaintStroke({ mode, first: cell, count: 1 });
      setFocused(cell);
      setAreaError(null);
      setFogError(null);
      paintCell(cell, mode);
    },
    onEnter: (cell) => {
      if (paintStroke === null) {
        return;
      }
      setPaintStroke((current) =>
        current === null ? current : { ...current, count: current.count + 1 },
      );
      paintCell(cell, paintStroke.mode);
    },
    onEnd: () => {
      if (paintStroke === null) {
        return;
      }
      setPaintStroke(null);
      const { mode, first, count } = paintStroke;
      const total = `${pending.size} case${pending.size > 1 ? 's' : ''}`;
      announce(
        count === 1
          ? `${cellName(first)} ${mode === 'add' ? 'ajoutée à' : 'retirée de'} la sélection : ${total}.`
          : `${count} cases ${mode === 'add' ? 'ajoutées à' : 'retirées de'} la sélection : ${total}.`,
      );
    },
  };

  const dragCells: EditorStroke = {
    onStart: (cell) => {
      setDragStroke({ first: cell, last: cell });
      setFocused(cell);
      setTokenError(null);
    },
    onEnter: (cell) => {
      if (dragStroke === null) {
        return;
      }
      setDragStroke({ first: dragStroke.first, last: cell });
      if (tool === 'measure') {
        setMeasurement(measureText(dragStroke.first, cell));
      }
    },
    onEnd: () => {
      if (dragStroke === null) {
        return;
      }
      setDragStroke(null);
      const { first, last } = dragStroke;
      if (sameCell(first, last)) {
        activateCell(first.col, first.row);
        return;
      }
      setAnchor(null);
      if (tool === 'measure') {
        const text = measureText(first, last);
        setMeasurement(text);
        announce(text);
        return;
      }
      const token = tokens.find((item) => sameCell(item.cell, first));
      if (token === undefined) {
        announce(`Aucun pion en ${cellName(first)}. Glissez un pion pour le déplacer.`);
        return;
      }
      setMovingTokenId(token.id);
      tokenMutation.mutate({ tokenId: token.id, cell: last });
    },
  };

  const canvasStroke: EditorStroke | null =
    map === null
      ? null
      : tool === 'area' || tool === 'fog'
        ? paintCells
        : tool === 'token' || tool === 'measure'
          ? dragCells
          : null;

  const editingTemplate: MapTemplateGm | null =
    templates.find(({ id }) => id === editingTemplateId) ?? null;

  const submitTemplate = (origin: { x: number; y: number }) => {
    const toNumber = (value: string) => Number(value.trim().replace(',', '.'));
    const size = toNumber(templateDraft.size);
    const width = toNumber(templateDraft.width);
    const direction = toNumber(templateDraft.direction);
    const label = templateDraft.label.trim();
    const hasDirection = templateDraft.shape === 'cone' || templateDraft.shape === 'line';
    const message =
      templateDraft.size.trim() === '' || !(size > 0 && size <= 150)
        ? TEMPLATE_SIZE_INVALID
        : templateDraft.shape === 'line' && !(width > 0 && width <= 30)
          ? TEMPLATE_WIDTH_INVALID
          : hasDirection && !(Number.isInteger(direction) && direction >= 0 && direction < 360)
            ? TEMPLATE_DIRECTION_INVALID
            : [...label].length > 60
              ? TEMPLATE_LABEL_TOO_LONG
              : null;
    setTemplateError(message);
    if (message !== null) {
      return;
    }
    const area: AreaSpec = {
      shape: templateDraft.shape,
      sizeMeters: size,
      origin,
      ...(templateDraft.shape === 'line' ? { widthMeters: width } : {}),
      ...(hasDirection ? { directionDegrees: direction } : {}),
    };
    if (editingTemplate === null) {
      templateMutation.mutate({
        kind: 'create',
        value: { area, ...(label === '' ? {} : { label }), public: templateDraft.isPublic },
      });
      return;
    }
    templateMutation.mutate({
      kind: 'update',
      id: editingTemplate.id,
      value: { area, label: label === '' ? null : label, public: templateDraft.isPublic },
    });
  };

  const chooseTool = (next: MapTool) => {
    setToolState(next);
    setAnchor(null);
    setPending(new Set());
    setSegmentError(null);
    setWallStart(null);
    setPressedAt(null);
    setPaintStroke(null);
    setDragStroke(null);
    setAreaError(null);
    setFogError(null);
    setTokenError(null);
    setMovingTokenId('');
    setMeasurement(null);
    setTemplateError(null);
    setEditingTemplateId(null);
  };

  const activateCell = (col: number, row: number) => {
    const cell = { col, row };
    if (map === null || !inGrid(cell)) {
      return;
    }
    setFocused(cell);
    if (tool === 'select') {
      setSelected(cell);
      return;
    }
    if (tool === 'wall' || tool === 'door') {
      if (anchor === null) {
        setAnchor(cell);
        setSegmentError(null);
        announce(`Départ : ${cellName(cell)}. Choisissez la case d’arrivée.`);
        return;
      }
      if (addSegment(anchor, cell, tool)) {
        setAnchor(null);
      }
      return;
    }
    if (tool === 'measure') {
      if (anchor === null) {
        setAnchor(cell);
        setMeasurement(null);
        announce(`Départ : ${cellName(cell)}. Choisissez la case d’arrivée.`);
        return;
      }
      const text = measureText(anchor, cell);
      setMeasurement(text);
      setAnchor(null);
      announce(text);
      return;
    }
    if (tool === 'area' || tool === 'fog') {
      togglePending(cell);
      return;
    }
    if (tool === 'template') {
      submitTemplate({ x: col + 0.5, y: row + 0.5 });
      return;
    }
    if (tool === 'decor') {
      const decor: DecorInput = { kind: decorKind, cell, rotation: 0, layer: decorLayer };
      update((value) => ({ ...value, decor: [...value.decor, decor] }));
      announce(
        `${decorLabel(decorKind)} posé en ${cellName(cell)}${decorLayer === 'gm' ? ', sur le calque MJ' : ''}.`,
      );
      return;
    }
    if (movingTokenId === '') {
      const token = tokens.find((item) => sameCell(item.cell, cell));
      if (token === undefined) {
        setTokenError(null);
        announce(`Aucun pion en ${cellName(cell)}. Choisissez d’abord le pion à déplacer.`);
        return;
      }
      setMovingTokenId(token.id);
      setTokenError(null);
      announce(`${nameOf(token)} choisi. Choisissez sa case d’arrivée.`);
      return;
    }
    tokenMutation.mutate({ tokenId: movingTokenId, cell });
  };

  const selectionItems = (): SelectionItem[] => {
    if (selected === null) {
      return [];
    }
    const items: SelectionItem[] = [];
    geometry.walls.forEach((wall, index) => {
      if (sidesTouching(wall, selected).length > 0) {
        items.push({
          id: `wall:${index}`,
          label: `Mur ${segmentLabel(wall)}`,
          door: null,
          removable: true,
          editable: false,
        });
      }
    });
    geometry.doors.forEach((door, index) => {
      if (sidesTouching(door, selected).length > 0) {
        items.push({
          id: `door:${index}`,
          label: `Porte${door.secret ? ' secrète' : ''} ${DOOR_STATE_LABELS[door.state]} ${segmentLabel(door)}`,
          door: { state: door.state },
          removable: true,
          editable: false,
        });
      }
    });
    geometry.areas.forEach((area, index) => {
      if (areaCells[index]?.has(cellIndex(selected)) === true) {
        items.push({
          id: `area:${index}`,
          label: `Zone ${area.name}${area.public ? '' : ' (réservée au MJ)'}`,
          door: null,
          removable: true,
          editable: false,
        });
      }
    });
    geometry.decor.forEach((decor, index) => {
      if (sameCell(decor.cell, selected)) {
        items.push({
          id: `decor:${index}`,
          label: `${decorLabel(decor.kind)}${decor.layer === 'gm' ? ' (calque MJ)' : ''}`,
          door: null,
          removable: true,
          editable: false,
        });
      }
    });
    templates.forEach((template, index) => {
      if (templateCells[index]?.has(cellIndex(selected)) === true) {
        items.push({
          id: `template:${template.id}`,
          label: `Gabarit : ${templateLabel(template.area, template.label, templateCells[index]?.size ?? 0, template.public)}`,
          door: null,
          removable: true,
          editable: true,
        });
      }
    });
    for (const token of tokens) {
      if (sameCell(token.cell, selected)) {
        items.push({
          id: `token:${token.id}`,
          label: `Pion ${nameOf(token)}, case ${cellName(token.cell)}${token.kind === 'creature' && token.hidden ? ' (caché)' : ''}`,
          door: null,
          removable: false,
          editable: false,
        });
      }
    }
    return items;
  };

  const describeCell = (cell: EditorCell): string => {
    const parts = [
      ...cell.tokens.map((token) => `pion ${token.name}${token.hidden ? ' (caché)' : ''}`),
      ...cell.decor.map((decor) => `${decor.name.toLowerCase()}${decor.gm ? ' (calque MJ)' : ''}`),
      cell.inArea ? 'zone' : null,
      ...cell.templates.map((name) => `gabarit ${name}`),
      ...cell.walls.map((wallSide) => `mur ${EDGE_SIDE_LABELS[wallSide]}`),
      ...cell.doors.map(
        (door) =>
          `porte${door.secret ? ' secrète' : ''} ${DOOR_STATE_LABELS[door.state]} ${EDGE_SIDE_LABELS[door.side]}`,
      ),
      cell.fog === 'hidden' ? 'cachée aux joueurs' : cell.fog === 'explored' ? 'explorée' : null,
      cell.pending ? 'dans la sélection' : null,
      cell.anchor ? 'case de départ' : null,
    ].filter((part): part is string => part !== null);
    return parts.length === 0 ? cell.name : `${cell.name} : ${parts.join(', ')}`;
  };

  const cellRows: EditorCell[][] = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_unused, col) => {
      const cell = { col, row };
      const index = cellIndex(cell);
      const cellTokens = tokens.filter(
        (token) => sameCell(token.cell, cell) && isVisible(token.layer === 'gm' ? 'gm' : 'tokens'),
      );
      const cellDecor = geometry.decor.filter(
        (decor) => sameCell(decor.cell, cell) && isVisible(decor.layer === 'gm' ? 'gm' : 'decor'),
      );
      const value: EditorCell = {
        key: `${col}-${row}`,
        col,
        row,
        name: cellName(cell),
        label: '',
        tokens: cellTokens.map((token) => ({
          id: token.id,
          name: nameOf(token),
          hidden: token.kind === 'creature' && token.hidden,
        })),
        decor: cellDecor.map((decor) => ({
          name: decorLabel(decor.kind),
          gm: decor.layer === 'gm',
        })),
        inArea: isVisible('decor') && areaCells.some((cells) => cells.has(index)),
        templates: templates.flatMap((template, position) =>
          templateCells[position]?.has(index) === true
            ? [template.label ?? TEMPLATE_SHAPE_LABELS[template.area.shape].toLowerCase()]
            : [],
        ),
        walls: geometry.walls.flatMap((wall) => sidesTouching(wall, cell)),
        doors: geometry.doors.flatMap((door) =>
          sidesTouching(door, cell).map((doorSide) => ({
            side: doorSide,
            state: door.state,
            secret: door.secret,
          })),
        ),
        fog: visibleCells.has(index) ? 'visible' : exploredCells.has(index) ? 'explored' : 'hidden',
        pending: pending.has(index),
        anchor: anchor !== null && sameCell(anchor, cell),
        selected: selected !== null && sameCell(selected, cell),
      };
      value.label = describeCell(value);
      return value;
    }),
  );

  const canvasMap = ((): PlayerMapViewState | null => {
    if (map === null) {
      return null;
    }
    try {
      const view = toGmMapView(
        {
          ...map,
          walls: withIds(geometry.walls, 'wall'),
          doors: withIds(geometry.doors, 'door'),
          areas: isVisible('decor') ? withIds(geometry.areas, 'area') : [],
          decor: withIds(
            geometry.decor.filter((decor) => isVisible(decor.layer === 'gm' ? 'gm' : 'decor')),
            'decor',
          ),
          tokens: tokens.filter((token) => isVisible(token.layer === 'gm' ? 'gm' : 'tokens')),
        },
        characterInfo,
      );
      const fogOf = cellRows.flat();
      return {
        ...view,
        cells: view.cells.map((cell, index) => ({
          ...cell,
          visibility: fogOf[index]?.fog ?? cell.visibility,
        })),
      };
    } catch {
      return null;
    }
  })();
  const canvasMarks = cellRows
    .flat()
    .flatMap((cell) =>
      (
        [
          ['template', cell.templates.length > 0],
          ['pending', cell.pending],
          ['selected', cell.selected],
          ['anchor', cell.anchor],
        ] as const
      ).flatMap(([kind, active]): EditorCellMark[] =>
        active ? [{ col: cell.col, row: cell.row, kind }] : [],
      ),
    )
    .concat(
      dragStroke === null || sameCell(dragStroke.first, dragStroke.last)
        ? []
        : [
            { ...dragStroke.first, kind: 'anchor' },
            { ...dragStroke.last, kind: 'selected' },
          ],
    );

  const toTokenOption = (token: TokenGm) => ({
    value: token.id,
    label: `${nameOf(token)} (${cellName(token.cell)})`,
  });

  const scene = sceneQuery.data?.view === 'gm' ? sceneQuery.data : null;
  const saveError = !saveMutation.isError
    ? null
    : saveMutation.error instanceof ApiError && saveMutation.error.problem.status === 412
      ? MAP_SAVE_CONFLICT
      : MAP_SAVE_ERROR;
  const backgroundError = !backgroundMutation.isError
    ? null
    : backgroundMutation.error instanceof ApiError &&
        backgroundMutation.error.problem.status === 413
      ? BACKGROUND_TOO_LARGE
      : backgroundMutation.error instanceof ApiError &&
          backgroundMutation.error.problem.status === 415
        ? BACKGROUND_UNSUPPORTED
        : BACKGROUND_ERROR;

  const removeAt = <Item>(items: Item[], index: number) =>
    items.filter((_item, position) => position !== index);

  return {
    isLoading: mapQuery.isPending,
    error: loadError,
    retry: () => void mapQuery.refetch(),
    backPath,
    name: map?.name ?? '',
    gridLabel:
      map === null
        ? ''
        : `${GRID_TYPE_LABELS[map.grid.type]} de ${cols} × ${rows} cases. 1 case = ${formatMeters(1, map.grid.cellSizeMeters)}.`,
    isSquare,
    cols,
    rows,
    columnLabels: Array.from({ length: cols }, (_, col) =>
      cellName({ col, row: 0 }).replace(/\d+$/, ''),
    ),
    cellRows,
    canvasMap,
    canvasMarks,
    canvasPointer,
    canvasStroke,
    focusedKey: `${focused.col}-${focused.row}`,
    focusCell: (col, row) => {
      const cell = {
        col: Math.min(Math.max(col, 0), cols - 1),
        row: Math.min(Math.max(row, 0), rows - 1),
      };
      setFocused(cell);
    },
    activateCell,
    tools: TOOLS.map(({ value, label, squareOnly }) => ({
      value,
      label,
      disabled: squareOnly && !isSquare,
    })),
    tool,
    setTool: (next) => chooseTool(next),
    toolHelp: TOOLS.find(({ value }) => value === tool)?.help ?? '',
    hexNote: isSquare ? null : 'Murs et portes : seulement sur une grille carrée.',
    anchorName: anchor === null ? null : cellName(anchor),
    cancelAnchor: () => {
      setAnchor(null);
      announce('Case de départ annulée.');
    },
    side,
    setSide,
    sideOptions: (Object.keys(EDGE_SIDE_LABELS) as EdgeSide[]).map((value) => ({
      value,
      label: EDGE_SIDE_LABELS[value],
    })),
    wallChainActive: wallStart !== null,
    endWallChain,
    segmentError,
    doorSecret,
    setDoorSecret,
    areaName,
    setAreaName: (name) => {
      setAreaNameState(name);
      setAreaError(null);
    },
    areaPublic,
    setAreaPublic,
    areaError,
    addArea: () => {
      const name = areaName.trim();
      const message =
        name === ''
          ? AREA_NAME_REQUIRED
          : [...name].length > 60
            ? AREA_NAME_TOO_LONG
            : pending.size === 0
              ? AREA_CELLS_REQUIRED
              : null;
      setAreaError(message);
      if (message !== null) {
        return;
      }
      const area: AreaInput = { name, cells: encodeCells(cols, rows, pending), public: areaPublic };
      update((value) => ({ ...value, areas: [...value.areas, area] }));
      announce(`Zone ${name} ajoutée : ${pending.size} case${pending.size > 1 ? 's' : ''}.`);
      setPending(new Set());
      setAreaNameState('');
    },
    pendingCount: pending.size,
    clearPending: () => {
      setPending(new Set());
      announce('Sélection de cases vidée.');
    },
    decorKind,
    setDecorKind,
    decorOptions: Object.entries(DECOR_LABELS).map(([value, label]) => ({ value, label })),
    decorLayer,
    setDecorLayer,
    tokenOptions: [{ value: '', label: 'Aucun pion choisi' }, ...tokens.map(toTokenOption)],
    movingTokenId,
    setMovingTokenId: (tokenId) => {
      setMovingTokenId(tokenId);
      setTokenError(null);
    },
    tokenError,
    applyFog: (action) => {
      if (pending.size === 0) {
        setFogError(FOG_CELLS_REQUIRED);
        return;
      }
      fogMutation.mutate({ action, cells: encodeCells(cols, rows, pending) });
    },
    resetFog: () => fogMutation.mutate({ action: 'reset' }),
    revealAll: map?.revealAll ?? false,
    setRevealAll: (revealAll) => revealAllMutation.mutate(revealAll),
    isFogPending: fogMutation.isPending || revealAllMutation.isPending,
    fogError,
    measurement,
    template: {
      shape: templateDraft.shape,
      setShape: (shape) => setTemplateDraft((value) => ({ ...value, shape })),
      shapeOptions: (Object.keys(TEMPLATE_SHAPE_LABELS) as TemplateShape[]).map((value) => ({
        value,
        label: TEMPLATE_SHAPE_LABELS[value],
      })),
      size: templateDraft.size,
      setSize: (size) => setTemplateDraft((value) => ({ ...value, size })),
      width: templateDraft.width,
      setWidth: (width) => setTemplateDraft((value) => ({ ...value, width })),
      direction: templateDraft.direction,
      setDirection: (direction) => setTemplateDraft((value) => ({ ...value, direction })),
      hasDirection: templateDraft.shape === 'cone' || templateDraft.shape === 'line',
      label: templateDraft.label,
      setLabel: (label) => setTemplateDraft((value) => ({ ...value, label })),
      isPublic: templateDraft.isPublic,
      setPublic: (isPublic) => setTemplateDraft((value) => ({ ...value, isPublic })),
      error: templateError,
      isPending: templateMutation.isPending,
      editingLabel:
        editingTemplate === null
          ? null
          : templateLabel(
              editingTemplate.area,
              editingTemplate.label,
              decodeSafe(editingTemplate.affectedCells).size,
              editingTemplate.public,
            ),
      editRequest: templateEditRequest,
      saveEdit: () => {
        if (editingTemplate !== null) {
          submitTemplate(editingTemplate.area.origin);
        }
      },
      cancelEdit: () => {
        setEditingTemplateId(null);
        setTemplateError(null);
        announce('Modification du gabarit annulée.');
      },
    },
    layers: LAYERS.map(({ key, label }) => ({ key, label, visible: isVisible(key) })),
    toggleLayer: (key) => {
      const next = new Set(hiddenLayers);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      setHiddenLayers(next);
    },
    selectedName: selected === null ? null : cellName(selected),
    selection: selectionItems(),
    editItem: (id) => {
      const [kind, templateId] = id.split(':');
      const template = templates.find((item) => kind === 'template' && item.id === templateId);
      if (template === undefined) {
        return;
      }
      const decimal = (value: number) => String(value).replace('.', ',');
      chooseTool('template');
      setTemplateDraft({
        shape: template.area.shape,
        size: decimal(template.area.sizeMeters),
        width: decimal(template.area.widthMeters ?? 1.5),
        direction: String(template.area.directionDegrees ?? 0),
        label: template.label ?? '',
        isPublic: template.public,
      });
      setEditingTemplateId(template.id);
      setTemplateEditRequest((value) => value + 1);
    },
    removeItem: (id) => {
      const [kind, position] = id.split(':');
      if (kind === 'template' && position !== undefined) {
        templateMutation.mutate({ kind: 'delete', id: position });
        return;
      }
      const index = Number(position);
      if (kind === 'wall') update((value) => ({ ...value, walls: removeAt(value.walls, index) }));
      if (kind === 'door') update((value) => ({ ...value, doors: removeAt(value.doors, index) }));
      if (kind === 'area') update((value) => ({ ...value, areas: removeAt(value.areas, index) }));
      if (kind === 'decor') update((value) => ({ ...value, decor: removeAt(value.decor, index) }));
      announce('Élément retiré. Enregistrez pour appliquer.');
    },
    toggleDoor: (id) => {
      const index = Number(id.split(':')[1]);
      const door = geometry.doors[index];
      if (door === undefined) {
        return;
      }
      const state: DoorState = door.state === 'open' ? 'closed' : 'open';
      if (door.id !== undefined) {
        doorMutation.mutate({ doorId: door.id, state });
        return;
      }
      update((value) => ({
        ...value,
        doors: value.doors.map((item, position) =>
          position === index ? { ...item, state } : item,
        ),
      }));
      announce(`Porte ${DOOR_STATE_LABELS[state]}.`);
    },
    doorError,
    textView: {
      templates: templates.map((template, index) =>
        templateLabel(
          template.area,
          template.label,
          templateCells[index]?.size ?? 0,
          template.public,
        ),
      ),
      walls: geometry.walls.map((wall) => `Mur ${segmentLabel(wall)}`),
      doors: geometry.doors.map(
        (door) =>
          `Porte${door.secret ? ' secrète' : ''} ${DOOR_STATE_LABELS[door.state]} ${segmentLabel(door)}`,
      ),
      areas: geometry.areas.map(
        (area, index) =>
          `Zone ${area.name}${area.public ? '' : ' (réservée au MJ)'} : ${areaCells[index]?.size ?? 0} case${(areaCells[index]?.size ?? 0) > 1 ? 's' : ''}`,
      ),
      decor: geometry.decor.map(
        (decor) =>
          `${decorLabel(decor.kind)}${decor.layer === 'gm' ? ' (calque MJ)' : ''}, case ${cellName(decor.cell)}`,
      ),
      tokens: tokens.map(
        (token) =>
          `${nameOf(token)}, case ${cellName(token.cell)}${token.layer === 'gm' ? ' (calque MJ)' : ''}${token.kind === 'creature' && token.hidden ? ' (caché)' : ''}`,
      ),
    },
    isDirty: draft !== null,
    save: () => {
      if (map === null || saveMutation.isPending) {
        return;
      }
      saveMutation.mutate({ geometry, version: map.geometryVersion });
    },
    isSaving: saveMutation.isPending,
    saveError,
    isConflict: saveError === MAP_SAVE_CONFLICT,
    reload: () => {
      setDraft(null);
      saveMutation.reset();
      void mapQuery.refetch().then(() => announce('Carte rechargée.'));
    },
    isActive: scene?.activeMap?.id === mapId,
    showToPlayers: () => showMutation.mutate(),
    isShowing: showMutation.isPending,
    showError: showMutation.isError ? MAP_SHOW_ERROR : null,
    hasBackground: map?.background !== null && map?.background !== undefined,
    uploadBackground: (file) => backgroundMutation.mutate(file),
    isUploading: backgroundMutation.isPending,
    backgroundError,
  };
}
