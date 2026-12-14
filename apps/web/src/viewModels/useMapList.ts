import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import type { GridType, MapSummary } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { mapEditorPath } from './campaignPaths';
import { noticeState } from './navigationNotice';
import { tableKeys } from './tableQueries';

export const MAP_NAME_MAX = 60;
export const MAP_SIZE_MAX = 100;
export const MAPS_LOAD_ERROR = 'Les cartes n’ont pas pu être chargées. Réessayez.';
export const MAP_NAME_REQUIRED = 'Donnez un nom à la carte.';
export const MAP_NAME_TOO_LONG = `Le nom fait ${MAP_NAME_MAX} caractères au plus.`;
export const MAP_SIZE_INVALID = `Saisissez un nombre entier de 1 à ${MAP_SIZE_MAX}.`;
export const MAP_CREATE_ERROR = 'La carte n’a pas pu être créée. Réessayez.';
export const MAP_CREATE_FORBIDDEN = 'Seul le MJ de la campagne peut créer une carte.';

export const GRID_TYPE_LABELS: Record<GridType, string> = {
  square: 'Grille carrée',
  hex: 'Grille hexagonale',
};

export interface MapListItem {
  id: string;
  name: string;
  path: string;
  details: string;
}

export interface CreateMapFormState {
  name: string;
  setName: (name: string) => void;
  nameError: string | null;
  gridType: GridType;
  setGridType: (gridType: GridType) => void;
  cols: string;
  setCols: (cols: string) => void;
  colsError: string | null;
  rows: string;
  setRows: (rows: string) => void;
  rowsError: string | null;
  attempt: number;
  submit: () => void;
  isPending: boolean;
  formError: string | null;
  reset: () => void;
}

export interface MapListState {
  items: MapListItem[];
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  create: CreateMapFormState;
}

export function mapDetails(map: Pick<MapSummary, 'grid' | 'active'>): string {
  return [
    `${GRID_TYPE_LABELS[map.grid.type]} de ${map.grid.cols} × ${map.grid.rows} cases`,
    map.active ? 'affichée aux joueurs' : null,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');
}

function sizeError(value: string): string | null {
  const size = Number(value.trim());
  return value.trim() !== '' && Number.isInteger(size) && size >= 1 && size <= MAP_SIZE_MAX
    ? null
    : MAP_SIZE_INVALID;
}

interface CreateDraft {
  name: string;
  gridType: GridType;
  cols: string;
  rows: string;
}

const EMPTY_DRAFT: CreateDraft = { name: '', gridType: 'square', cols: '20', rows: '15' };

export function useMapList(): MapListState {
  const { campaignId = '' } = useParams();
  const { maps } = useRepositories();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<CreateDraft>(EMPTY_DRAFT);
  const [checks, setChecks] = useState<{
    name: string | null;
    cols: string | null;
    rows: string | null;
  }>({ name: null, cols: null, rows: null });
  const [attempt, setAttempt] = useState(0);

  const query = useQuery({
    queryKey: tableKeys.maps(campaignId),
    queryFn: () => maps.listMaps(campaignId, { limit: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      maps.createMap(campaignId, {
        name: draft.name.trim(),
        grid: { type: draft.gridType, cols: Number(draft.cols), rows: Number(draft.rows) },
      }),
    onSuccess: (map) => {
      void queryClient.invalidateQueries({ queryKey: tableKeys.maps(campaignId) });
      queryClient.setQueryData(tableKeys.map(campaignId, map.id), map);
      void navigate(mapEditorPath(campaignId, map.id), {
        state: noticeState(`Carte créée : ${map.name}.`),
      });
    },
  });

  const formError = !createMutation.isError
    ? null
    : createMutation.error instanceof ApiError && createMutation.error.problem.status === 403
      ? MAP_CREATE_FORBIDDEN
      : MAP_CREATE_ERROR;

  return {
    items: (query.data?.items ?? []).map((map) => ({
      id: map.id,
      name: map.name,
      path: mapEditorPath(campaignId, map.id),
      details: mapDetails(map),
    })),
    isLoading: query.isPending,
    error: query.isError ? MAPS_LOAD_ERROR : null,
    retry: () => void query.refetch(),
    create: {
      name: draft.name,
      setName: (name) => {
        setDraft((value) => ({ ...value, name }));
        setChecks((value) => ({ ...value, name: null }));
      },
      nameError: checks.name,
      gridType: draft.gridType,
      setGridType: (gridType) => setDraft((value) => ({ ...value, gridType })),
      cols: draft.cols,
      setCols: (cols) => {
        setDraft((value) => ({ ...value, cols }));
        setChecks((value) => ({ ...value, cols: null }));
      },
      colsError: checks.cols,
      rows: draft.rows,
      setRows: (rows) => {
        setDraft((value) => ({ ...value, rows }));
        setChecks((value) => ({ ...value, rows: null }));
      },
      rowsError: checks.rows,
      attempt,
      submit: () => {
        if (createMutation.isPending) {
          return;
        }
        const name = draft.name.trim();
        const next = {
          name:
            name === ''
              ? MAP_NAME_REQUIRED
              : [...name].length > MAP_NAME_MAX
                ? MAP_NAME_TOO_LONG
                : null,
          cols: sizeError(draft.cols),
          rows: sizeError(draft.rows),
        };
        setChecks(next);
        setAttempt((value) => value + 1);
        if (next.name === null && next.cols === null && next.rows === null) {
          createMutation.mutate();
        }
      },
      isPending: createMutation.isPending,
      formError,
      reset: () => {
        setDraft(EMPTY_DRAFT);
        setChecks({ name: null, cols: null, rows: null });
        createMutation.reset();
      },
    },
  };
}
