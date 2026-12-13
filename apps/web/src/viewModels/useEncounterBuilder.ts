import {
  skipToken,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement, useRouteStatus } from '../app/routeStatusHooks';
import type { Encounter, EncounterCreatureInput, Monster } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { errorCode } from './campaignMembership';
import { campaignPreparationPath, encounterPath, NEW_ENCOUNTER_SLUG } from './campaignPaths';
import { toDifficultyView, type DifficultyView } from './encounters';
import { formatChallengeRating, formatExperience } from './monsterSheet';
import { noticeFrom, noticeState } from './navigationNotice';
import { tableKeys } from './tableQueries';
import { useBestiary, type BestiaryScreenState } from './useBestiary';

export const ENCOUNTER_NAME_MAX = 60;
export const ENCOUNTER_COUNT_MAX = 20;
export const ENCOUNTER_LOAD_ERROR = 'La rencontre n’a pas pu être chargée. Réessayez.';
export const ENCOUNTER_NOT_FOUND = 'Cette rencontre n’existe pas.';
export const ENCOUNTER_NAME_REQUIRED = 'Donnez un nom à la rencontre.';
export const ENCOUNTER_NAME_TOO_LONG = `Le nom fait ${ENCOUNTER_NAME_MAX} caractères au plus.`;
export const ENCOUNTER_CREATURES_REQUIRED = 'Ajoutez au moins une créature depuis le bestiaire.';
export const PARTY_LEVELS_INVALID =
  'Saisissez de 1 à 10 niveaux entre 1 et 20, séparés par des virgules, ou laissez vide.';
export const ENCOUNTER_SAVE_ERROR = 'La rencontre n’a pas pu être enregistrée. Réessayez.';
export const ENCOUNTER_PLACE_UNSAVED = 'Enregistrez la rencontre avant de la placer sur une carte.';
export const ENCOUNTER_PLACE_ERROR = 'La rencontre n’a pas pu être placée. Réessayez.';
export const ENCOUNTER_CELL_OCCUPIED = 'Une case prévue est déjà occupée sur cette carte.';
export const ENCOUNTER_DELETE_ERROR = 'La rencontre n’a pas pu être supprimée. Réessayez.';

export interface DraftCreature {
  monsterId: string;
  name: string;
  count: number;
  hidden: boolean;
  displayName: string | null;
}

interface Draft {
  name: string;
  creatures: DraftCreature[];
  partyLevels: string;
}

export interface EncounterCreatureView {
  monsterId: string;
  name: string;
  challengeRating: string;
  xp: string;
  count: number;
  canDecrease: boolean;
  canIncrease: boolean;
  hidden: boolean;
}

export interface MapChoice {
  value: string;
  label: string;
}

export interface EncounterBuilderState {
  isNew: boolean;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  backPath: string;
  bestiary: BestiaryScreenState;
  addCreature: (monsterId: string) => void;
  name: string;
  setName: (name: string) => void;
  nameError: string | null;
  creatures: EncounterCreatureView[];
  creaturesError: string | null;
  changeCount: (monsterId: string, delta: number) => void;
  setHidden: (monsterId: string, hidden: boolean) => void;
  removeCreature: (monsterId: string) => void;
  partyLevels: string;
  setPartyLevels: (levels: string) => void;
  partyLevelsHelp: string;
  partyLevelsError: string | null;
  difficulty: DifficultyView | null;
  isDirty: boolean;
  save: () => void;
  isSaving: boolean;
  formError: string | null;
  mapChoices: MapChoice[];
  place: (mapId: string, hitPointMethod: 'average' | 'roll') => Promise<string | null>;
  remove: () => Promise<string | null>;
}

function fromEncounter(encounter: Encounter, defaultLevels: string): Draft {
  return {
    name: encounter.name,
    creatures: encounter.creatures.map((creature) => ({
      monsterId: creature.monster.id,
      name: creature.monster.name,
      count: creature.count,
      hidden: creature.hidden,
      displayName: creature.displayName,
    })),
    partyLevels: encounter.partyLevels === null ? defaultLevels : encounter.partyLevels.join(', '),
  };
}

function parseLevels(text: string): number[] | null | 'invalid' {
  const parts = text
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part !== '');
  if (parts.length === 0) {
    return null;
  }
  const levels = parts.map(Number);
  const valid =
    levels.length <= 10 &&
    levels.every((level) => Number.isInteger(level) && level >= 1 && level <= 20);
  return valid ? levels : 'invalid';
}

export function useEncounterBuilder(): EncounterBuilderState {
  const { campaignId = '', encounterId = NEW_ENCOUNTER_SLUG } = useParams();
  const isNew = encounterId === NEW_ENCOUNTER_SLUG;
  const repositories = useRepositories();
  const { encounters, campaigns, scenes, srd } = repositories;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const announce = useRouteAnnouncement();
  useRouteStatus(noticeFrom(location.state));
  const bestiary = useBestiary();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [checks, setChecks] = useState<{
    name: string | null;
    creatures: string | null;
    partyLevels: string | null;
  }>({ name: null, creatures: null, partyLevels: null });

  const encounterQuery = useQuery({
    queryKey: tableKeys.encounter(campaignId, encounterId),
    queryFn: isNew ? skipToken : () => encounters.get(encounterId),
  });
  const membersQuery = useQuery({
    queryKey: tableKeys.members(campaignId),
    queryFn: () => campaigns.listMembers(campaignId, { limit: 100 }),
  });
  const sceneQuery = useQuery({
    queryKey: tableKeys.scene(campaignId),
    queryFn: () => scenes.getScene(campaignId),
  });

  const defaultLevels = (membersQuery.data?.items ?? [])
    .flatMap(({ character }) =>
      character === null || character === undefined || character.status !== 'active'
        ? []
        : [character.level],
    )
    .join(', ');
  const saved = encounterQuery.data;
  const base: Draft =
    saved === undefined
      ? { name: '', creatures: [], partyLevels: defaultLevels }
      : fromEncounter(saved, defaultLevels);
  const current = draft ?? base;
  const update = (change: (value: Draft) => Draft) => setDraft(change(current));

  const monsterQueries = useQueries({
    queries: current.creatures.map(({ monsterId }) => ({
      queryKey: ['srd', 'monsters', monsterId],
      queryFn: () => srd.getMonster(monsterId),
      staleTime: Infinity,
    })),
  });
  const monsters = new Map<string, Monster>();
  for (const { data } of monsterQueries) {
    if (data !== undefined) {
      monsters.set(data.id, data);
    }
  }
  const knownXp = new Map(bestiary.results.map(({ id, xp }) => [id, xp]));

  const toInput = (): { creatures: EncounterCreatureInput[]; partyLevels: number[] | null } => {
    const parsed = parseLevels(current.partyLevels);
    const levels = parsed === 'invalid' ? null : parsed;
    return {
      creatures: current.creatures.map((creature) => ({
        monsterId: creature.monsterId,
        count: creature.count,
        hidden: creature.hidden,
        ...(creature.displayName === null ? {} : { displayName: creature.displayName }),
      })),
      partyLevels: levels !== null && levels.join(', ') === defaultLevels ? null : levels,
    };
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { creatures, partyLevels } = toInput();
      const name = current.name.trim();
      return isNew
        ? encounters.create(campaignId, { name, creatures, partyLevels })
        : encounters.update(encounterId, { name, creatures, partyLevels });
    },
    onSuccess: (encounter) => {
      void queryClient.invalidateQueries({ queryKey: tableKeys.encounters(campaignId) });
      queryClient.setQueryData(tableKeys.encounter(campaignId, encounter.id), encounter);
      setDraft(null);
      const message = `Rencontre enregistrée : ${encounter.name}. Difficulté recalculée par le serveur.`;
      if (isNew) {
        void navigate(encounterPath(campaignId, encounter.id), {
          replace: true,
          state: noticeState(message),
        });
        return;
      }
      announce(message);
    },
  });

  const placeMutation = useMutation({
    mutationFn: (input: { mapId: string; hitPointMethod: 'average' | 'roll' }) =>
      encounters.place(encounterId, input),
    onSuccess: (placed, { mapId }) => {
      void queryClient.invalidateQueries({ queryKey: tableKeys.all(campaignId) });
      const mapName = mapChoices.find(({ value }) => value === mapId)?.label ?? 'la carte';
      announce(
        `${placed.tokens.length} pion${placed.tokens.length > 1 ? 's' : ''} placé${placed.tokens.length > 1 ? 's' : ''} sur ${mapName}.`,
      );
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => encounters.remove(encounterId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: tableKeys.encounters(campaignId) });
      void navigate(`${campaignPreparationPath(campaignId)}/rencontres`, {
        state: noticeState(`Rencontre supprimée : ${current.name}.`),
      });
    },
  });

  const scene = sceneQuery.data?.view === 'gm' ? sceneQuery.data : null;
  const mapChoices: MapChoice[] =
    scene?.activeMap === null || scene?.activeMap === undefined
      ? []
      : [{ value: scene.activeMap.id, label: `${scene.activeMap.name} (carte active)` }];

  const isDirty = draft !== null;
  const error = encounterQuery.isError
    ? encounterQuery.error instanceof ApiError && encounterQuery.error.problem.status === 404
      ? ENCOUNTER_NOT_FOUND
      : ENCOUNTER_LOAD_ERROR
    : null;

  return {
    isNew,
    isLoading: !isNew && encounterQuery.isPending,
    error,
    retry: () => void encounterQuery.refetch(),
    backPath: `${campaignPreparationPath(campaignId)}/rencontres`,
    bestiary,
    addCreature: (monsterId) => {
      const result = bestiary.results.find(({ id }) => id === monsterId);
      if (result === undefined) {
        return;
      }
      const existing = current.creatures.find((creature) => creature.monsterId === monsterId);
      if (existing !== undefined) {
        if (existing.count < ENCOUNTER_COUNT_MAX) {
          update((value) => ({
            ...value,
            creatures: value.creatures.map((creature) =>
              creature.monsterId === monsterId
                ? { ...creature, count: creature.count + 1 }
                : creature,
            ),
          }));
        }
        announce(
          `${result.name} : ${Math.min(ENCOUNTER_COUNT_MAX, existing.count + 1)} dans la rencontre.`,
        );
        return;
      }
      update((value) => ({
        ...value,
        creatures: [
          ...value.creatures,
          { monsterId, name: result.name, count: 1, hidden: false, displayName: null },
        ],
      }));
      setChecks((value) => ({ ...value, creatures: null }));
      announce(`${result.name} ajouté à la rencontre.`);
    },
    name: current.name,
    setName: (name) => {
      update((value) => ({ ...value, name }));
      setChecks((value) => ({ ...value, name: null }));
    },
    nameError: checks.name,
    creatures: current.creatures.map((creature) => {
      const monster = monsters.get(creature.monsterId);
      const xp = monster?.xp ?? knownXp.get(creature.monsterId);
      return {
        monsterId: creature.monsterId,
        name: creature.name,
        challengeRating:
          monster === undefined ? '—' : formatChallengeRating(monster.challengeRating),
        xp: xp === undefined ? '—' : formatExperience(xp),
        count: creature.count,
        canDecrease: creature.count > 1,
        canIncrease: creature.count < ENCOUNTER_COUNT_MAX,
        hidden: creature.hidden,
      };
    }),
    creaturesError: checks.creatures,
    changeCount: (monsterId, delta) => {
      update((value) => ({
        ...value,
        creatures: value.creatures.map((creature) =>
          creature.monsterId === monsterId
            ? {
                ...creature,
                count: Math.min(ENCOUNTER_COUNT_MAX, Math.max(1, creature.count + delta)),
              }
            : creature,
        ),
      }));
    },
    setHidden: (monsterId, hidden) => {
      update((value) => ({
        ...value,
        creatures: value.creatures.map((creature) =>
          creature.monsterId === monsterId ? { ...creature, hidden } : creature,
        ),
      }));
    },
    removeCreature: (monsterId) => {
      const removed = current.creatures.find((creature) => creature.monsterId === monsterId);
      update((value) => ({
        ...value,
        creatures: value.creatures.filter((creature) => creature.monsterId !== monsterId),
      }));
      if (removed !== undefined) {
        announce(`${removed.name} retiré de la rencontre.`);
      }
    },
    partyLevels: current.partyLevels,
    setPartyLevels: (partyLevels) => {
      update((value) => ({ ...value, partyLevels }));
      setChecks((value) => ({ ...value, partyLevels: null }));
    },
    partyLevelsHelp:
      defaultLevels === ''
        ? 'Aucun personnage actif dans la campagne : saisissez les niveaux, par exemple « 3, 3, 2 ».'
        : `Par défaut, les niveaux des personnages de la campagne : ${defaultLevels}.`,
    partyLevelsError: checks.partyLevels,
    difficulty: saved === undefined ? null : toDifficultyView(saved.difficulty),
    isDirty,
    save: () => {
      if (saveMutation.isPending) {
        return;
      }
      const name = current.name.trim();
      const next = {
        name:
          name === ''
            ? ENCOUNTER_NAME_REQUIRED
            : [...name].length > ENCOUNTER_NAME_MAX
              ? ENCOUNTER_NAME_TOO_LONG
              : null,
        creatures: current.creatures.length === 0 ? ENCOUNTER_CREATURES_REQUIRED : null,
        partyLevels: parseLevels(current.partyLevels) === 'invalid' ? PARTY_LEVELS_INVALID : null,
      };
      setChecks(next);
      if (next.name === null && next.creatures === null && next.partyLevels === null) {
        saveMutation.mutate();
      }
    },
    isSaving: saveMutation.isPending,
    formError: saveMutation.isError ? ENCOUNTER_SAVE_ERROR : null,
    mapChoices,
    place: async (mapId, hitPointMethod) => {
      if (isNew || isDirty) {
        return ENCOUNTER_PLACE_UNSAVED;
      }
      try {
        await placeMutation.mutateAsync({ mapId, hitPointMethod });
        return null;
      } catch (placeError) {
        return errorCode(placeError) === 'cell_occupied'
          ? ENCOUNTER_CELL_OCCUPIED
          : ENCOUNTER_PLACE_ERROR;
      }
    },
    remove: async () => {
      try {
        await removeMutation.mutateAsync();
        return null;
      } catch {
        return ENCOUNTER_DELETE_ERROR;
      }
    },
  };
}
