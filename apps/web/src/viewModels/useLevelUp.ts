import { getAbilityModifier } from '@lanterne/rules-engine';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useDiceAnimation } from '../app/diceAnimationHooks';
import { useRepositories } from '../app/repositoriesContext';
import type {
  AbilityCode,
  AbilityIncreasesInput,
  CharacterActionResult,
  ChoiceGroup,
  LevelUpOptions,
} from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { errorCode } from './campaignMembership';
import { characterSheetPath } from './campaignPaths';
import { optionLabel, remainingText, toggleOption } from './characterCreation';
import { CHARACTER_MAX_LEVEL } from './characterSheet';
import { noticeState } from './navigationNotice';
import { ABILITY_LABELS } from './srdLabels';
import type { CreationChoiceGroup } from './useCharacterCreation';
import { characterQueryKey } from './useCharacterSheet';

export const LEVEL_UP_LOAD_ERROR = 'Les choix de la montée de niveau n’ont pas pu être chargés.';
export const LEVEL_UP_NOT_FOUND = 'Ce personnage n’existe pas ou ne vous appartient pas.';
export const LEVEL_UP_MAX_REACHED = `Ce personnage a atteint le niveau ${CHARACTER_MAX_LEVEL}, le maximum de Lanterne.`;
export const LEVEL_UP_FAILED = 'La montée de niveau n’a pas abouti. Vérifiez vos choix.';
export const LEVEL_UP_CHOICES_MISSING = 'Terminez les choix avant de monter de niveau.';
export const LEVEL_UP_POINTS_MISSING = 'Répartissez tous les points de caractéristiques.';

const ABILITY_ORDER: readonly AbilityCode[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export type HitPointMethod = 'average' | 'roll';

export interface LevelUpAbilityRow {
  code: AbilityCode;
  label: string;
  before: number;
  added: number;
  after: number;
  canIncrease: boolean;
  canDecrease: boolean;
}

export interface LevelUpAbilityIncrease {
  points: number;
  remaining: string;
  rows: LevelUpAbilityRow[];
}

export interface LevelUpState {
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  characterName: string;
  sheetPath: string;
  fromLevel: number;
  toLevel: number;
  hitPointMethod: HitPointMethod;
  setHitPointMethod: (method: HitPointMethod) => void;
  hitPointsCalculation: string;
  features: { id: string; name: string; source: string }[];
  groups: CreationChoiceGroup[];
  choose: (groupId: string, optionId: string) => void;
  abilityIncrease: LevelUpAbilityIncrease | null;
  increase: (code: AbilityCode) => void;
  decrease: (code: AbilityCode) => void;
  summary: string[];
  submitLabel: string;
  submit: () => void;
  isSubmitting: boolean;
  formError: string | null;
}

function signed(value: number): string {
  return value < 0 ? `${value}` : `+${value}`;
}

function loadError(error: unknown): string {
  if (errorCode(error) === 'level_max_reached') {
    return LEVEL_UP_MAX_REACHED;
  }
  if (error instanceof ApiError && [403, 404].includes(error.problem.status)) {
    return LEVEL_UP_NOT_FOUND;
  }
  return LEVEL_UP_LOAD_ERROR;
}

function doneNotice(result: CharacterActionResult, gainedFrom: number): string {
  const max = result.character.hitPoints?.max;
  const roll = result.rolls[0];
  const gain = max === null || max === undefined ? null : max - gainedFrom;
  return [
    `Niveau ${result.character.level} atteint.`,
    gain === null ? null : `PV maximum : ${max} (${signed(gain)}).`,
    roll === undefined ? null : `Dé de vie lancé par le serveur : ${roll.total}.`,
  ]
    .filter((part): part is string => part !== null)
    .join(' ');
}

export function useLevelUp(): LevelUpState {
  const { characterId = '' } = useParams();
  const { characters } = useRepositories();
  const queryClient = useQueryClient();
  const animateDice = useDiceAnimation();
  const navigate = useNavigate();
  const [hitPointMethod, setHitPointMethod] = useState<HitPointMethod>('average');
  const [pendingChoices, setPendingChoices] = useState<Record<string, string[]>>({});
  const [increases, setIncreases] = useState<Partial<Record<AbilityCode, number>>>({});
  const [checkError, setCheckError] = useState<string | null>(null);

  const characterQuery = useQuery({
    queryKey: characterQueryKey(characterId),
    queryFn: () => characters.get(characterId),
  });
  const character = characterQuery.data?.view === 'owner' ? characterQuery.data : null;
  const optionsQuery = useQuery({
    queryKey: ['characters', 'level-up', characterId],
    queryFn: character === null ? skipToken : () => characters.getLevelUpOptions(characterId),
    staleTime: 0,
  });
  const options: LevelUpOptions | undefined = optionsQuery.data;

  const groupsWithChoices: ChoiceGroup[] = (options?.groups ?? []).map((group) => ({
    ...group,
    chosen: pendingChoices[group.id] ?? group.chosen,
  }));

  const abilities = character?.abilities ?? null;
  const rule = options?.abilityIncrease ?? null;
  const spent = Object.values(increases).reduce((total, points) => total + (points ?? 0), 0);
  const rows: LevelUpAbilityRow[] =
    abilities === null || rule === null
      ? []
      : ABILITY_ORDER.map((code) => {
          const before = abilities[code].score;
          const added = increases[code] ?? 0;
          return {
            code,
            label: ABILITY_LABELS[code],
            before,
            added,
            after: before + added,
            canIncrease:
              spent < rule.points && added < rule.maxPerAbility && before + added < rule.cap,
            canDecrease: added > 0,
          };
        });

  const conBefore = abilities?.con.modifier ?? 0;
  const conScoreAfter = (abilities?.con.score ?? 10) + (increases.con ?? 0);
  const conAfter = abilities === null ? 0 : getAbilityModifier(conScoreAfter);
  const fromLevel = options?.fromLevel ?? character?.level ?? 1;
  const die = options?.hitPoints.die ?? '';
  const average = options?.hitPoints.average ?? 0;
  const retroactive = (conAfter - conBefore) * fromLevel;
  const hitPointsCalculation =
    hitPointMethod === 'average'
      ? `Moyenne du ${die} : ${average}, Constitution ${signed(conAfter)} : ${Math.max(1, average + conAfter)} PV de plus (au moins 1).`
      : `Jet du ${die} par le serveur, Constitution ${signed(conAfter)} : entre ${Math.max(1, 1 + conAfter)} et ${Math.max(1, Number(die.slice(1)) + conAfter)} PV de plus (au moins 1).`;
  const retroactiveLine =
    retroactive === 0
      ? null
      : `Constitution : ${signed(retroactive)} PV pour les ${fromLevel} niveaux déjà atteints.`;

  const className = character?.class?.name ?? 'Classe';
  const toLevel = options?.toLevel ?? fromLevel + 1;
  const features = (options?.grantedFeatures ?? []).map((feature) => ({
    id: feature.id,
    name: feature.name,
    source: `${className}, niveau ${toLevel}`,
  }));

  const levelUpMutation = useMutation({
    mutationFn: () =>
      characters.levelUp(characterId, {
        hitPointMethod,
        choices: groupsWithChoices.map((group) => ({
          groupId: group.id,
          optionIds: group.chosen,
        })),
        ...(rule === null
          ? {}
          : {
              abilityIncreases: Object.fromEntries(
                Object.entries(increases).filter(([, points]) => (points ?? 0) > 0),
              ) as AbilityIncreasesInput,
            }),
      }),
    onSuccess: (result) => {
      animateDice(result.rolls);
      const maxBefore = character?.hitPoints?.max ?? 0;
      queryClient.setQueryData(characterQueryKey(characterId), result.character);
      queryClient.removeQueries({ queryKey: ['characters', 'level-up', characterId] });
      void queryClient.invalidateQueries({ queryKey: ['characters'] });
      void navigate(characterSheetPath(characterId), {
        state: noticeState(doneNotice(result, maxBefore)),
      });
    },
  });

  const summary = [
    `Niveau ${fromLevel} → ${toLevel}.`,
    hitPointMethod === 'average'
      ? `PV : ${signed(Math.max(1, average + conAfter) + retroactive)}.`
      : `PV : jet du ${die} par le serveur, Constitution ${signed(conAfter)}.`,
    retroactiveLine,
    features.length === 0 ? null : `Capacités : ${features.map(({ name }) => name).join(', ')}.`,
    ...groupsWithChoices.map(
      (group) =>
        `Choix : ${group.chosen
          .map((id) => group.options.find((option) => option.id === id))
          .flatMap((option) => (option === undefined ? [] : [optionLabel(option)]))
          .join(', ')}.`,
    ),
    rows.some(({ added }) => added > 0)
      ? `Caractéristiques : ${rows
          .filter(({ added }) => added > 0)
          .map(({ label, before, after }) => `${label} ${before} → ${after}`)
          .join(', ')}.`
      : null,
  ].filter((line): line is string => line !== null);

  const error = characterQuery.isError
    ? loadError(characterQuery.error)
    : characterQuery.data !== undefined && character === null
      ? LEVEL_UP_NOT_FOUND
      : optionsQuery.isError
        ? loadError(optionsQuery.error)
        : null;

  return {
    isLoading: error === null && (characterQuery.isPending || optionsQuery.isPending),
    error,
    retry: () => {
      void characterQuery.refetch();
      void optionsQuery.refetch();
    },
    characterName: character?.name ?? 'Personnage',
    sheetPath: characterSheetPath(characterId),
    fromLevel,
    toLevel,
    hitPointMethod,
    setHitPointMethod,
    hitPointsCalculation,
    features,
    groups: groupsWithChoices.map((group, index) => {
      const full = group.choose > 1 && group.chosen.length >= group.choose;
      return {
        id: group.id,
        legend: `Choix ${index + 1} du niveau ${toLevel}`,
        multiple: group.choose > 1,
        remaining: remainingText(group),
        options: group.options.map((option) => {
          const selected = group.chosen.includes(option.id);
          return {
            id: option.id,
            label: optionLabel(option),
            detail: null,
            selected,
            disabled: full && !selected,
          };
        }),
      };
    }),
    choose: (groupId, optionId) => {
      const group = groupsWithChoices.find(({ id }) => id === groupId);
      if (group !== undefined) {
        setPendingChoices((current) => ({ ...current, [groupId]: toggleOption(group, optionId) }));
        setCheckError(null);
      }
    },
    abilityIncrease:
      rule === null
        ? null
        : {
            points: rule.points,
            remaining: `${rule.points - spent} point${rule.points - spent > 1 ? 's' : ''} à répartir sur ${rule.points}, ${rule.maxPerAbility} au plus par caractéristique, plafond ${rule.cap}.`,
            rows,
          },
    increase: (code) => {
      if (rows.find((row) => row.code === code)?.canIncrease === true) {
        setIncreases((current) => ({ ...current, [code]: (current[code] ?? 0) + 1 }));
        setCheckError(null);
      }
    },
    decrease: (code) => {
      if (rows.find((row) => row.code === code)?.canDecrease === true) {
        setIncreases((current) => ({ ...current, [code]: (current[code] ?? 0) - 1 }));
      }
    },
    summary,
    submitLabel: `Monter au niveau ${toLevel}`,
    submit: () => {
      if (levelUpMutation.isPending) {
        return;
      }
      const incomplete = groupsWithChoices.some(
        (group) => group.chosen.length < Math.min(group.choose, group.options.length),
      );
      if (incomplete) {
        setCheckError(LEVEL_UP_CHOICES_MISSING);
        return;
      }
      if (rule !== null && spent < rule.points) {
        setCheckError(LEVEL_UP_POINTS_MISSING);
        return;
      }
      setCheckError(null);
      levelUpMutation.mutate();
    },
    isSubmitting: levelUpMutation.isPending,
    formError: checkError ?? (levelUpMutation.isError ? LEVEL_UP_FAILED : null),
  };
}
