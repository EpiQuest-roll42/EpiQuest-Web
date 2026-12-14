import { useEffect, useMemo, useState } from 'react';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { useDiceAnimation } from '../app/diceAnimationHooks';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import type {
  AbilityCode,
  AbilityMethod,
  AbilityOptions,
  ChoiceGroup,
  CharacterOwnerView,
  CharacterView,
  CreationOptions,
  CreationStep,
  SpellSummary,
  UpdateCreationInput,
} from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { characterCreationPath, characterSheetPath } from './campaignPaths';
import {
  ABILITY_ORDER,
  CREATION_STEPS,
  METHOD_LABELS,
  assignValue,
  canChangePointBuy,
  defaultValues,
  firstIncompleteSlug,
  isStepSlug,
  isValidAssignment,
  neighbourSteps,
  optionLabel,
  pointBuyRange,
  pointBuySpent,
  remainingText,
  stepDefinition,
  toWarningViews,
  toggleOption,
  type AbilityValues,
  type CreationWarningView,
  type StepSlug,
} from './characterCreation';
import { ABILITY_ABBREVIATIONS, characterSummary, formatMeters } from './characterSheet';
import { formatSigned } from './monsterSheet';
import { rollDetail } from './rollResult';
import { ABILITY_LABELS, SIZE_LABELS } from './srdLabels';
import { characterQueryKey } from './useCharacterSheet';

export const CREATION_LOAD_ERROR_MESSAGE = 'Impossible de charger la création. Réessayez.';
export const CREATION_NOT_DRAFT_MESSAGE = 'Ce personnage est déjà terminé.';
export const CHOICE_ERROR_MESSAGE = "Ce choix n'a pas été enregistré. Réessayez.";
export const ABILITIES_ERROR_MESSAGE = "Les caractéristiques n'ont pas été enregistrées.";
export const ROLL_ABILITIES_ERROR_MESSAGE = 'Le tirage a échoué. Réessayez.';
export const FINALIZE_ERROR_MESSAGE = 'La création est incomplète : corrigez les points signalés.';
export const DRAFT_SAVED_MESSAGE = 'Brouillon enregistré.';
export const ABILITIES_INCOMPLETE_MESSAGE =
  "Caractéristiques incomplètes : elles n'ont pas été enregistrées.";

const SCHOOL_LABELS: Readonly<Record<string, string>> = {
  abjuration: 'abjuration',
  conjuration: 'invocation',
  divination: 'divination',
  enchantment: 'enchantement',
  evocation: 'évocation',
  illusion: 'illusion',
  necromancy: 'nécromancie',
  transmutation: 'transmutation',
};

export type StepStatus = 'done' | 'todo';

export interface CreationStepItem {
  slug: StepSlug;
  number: number;
  title: string;
  path: string;
  status: StepStatus;
  statusLabel: string;
  isCurrent: boolean;
}

export interface CreationChoiceOption {
  id: string;
  label: string;
  detail: string | null;
  selected: boolean;
  disabled: boolean;
}

export interface CreationChoiceGroup {
  id: string;
  legend: string;
  multiple: boolean;
  remaining: string;
  options: CreationChoiceOption[];
}

export interface CreationDetail {
  title: string;
  items: { term: string; value: string }[];
  description: string[];
}

export interface AbilityRow {
  code: AbilityCode;
  label: string;
  abbreviation: string;
  base: number;
  bonus: string;
  total: number;
  modifier: string;
  canDecrease: boolean;
  canIncrease: boolean;
}

export interface AbilityStepState {
  methods: { value: AbilityMethod; label: string }[];
  method: AbilityMethod | null;
  rows: AbilityRow[];
  valueOptions: number[];
  pointsRemaining: { remaining: number; budget: number } | null;
  rolledDetails: string[] | null;
  canRoll: boolean;
  isRolling: boolean;
  isDirty: boolean;
  isValid: boolean;
}

export type CreationStepContent =
  | { kind: 'choices'; groups: CreationChoiceGroup[]; detail: CreationDetail | null }
  | { kind: 'abilities'; abilities: AbilityStepState | null }
  | { kind: 'prerequisite'; message: string; slug: StepSlug; linkLabel: string }
  | { kind: 'not-applicable'; message: string }
  | { kind: 'summary'; warnings: CreationWarningView[] };

export interface CreationPreview {
  name: string;
  summary: string;
  stats: { label: string; value: string }[];
  savingThrows: string;
  notes: string[];
}

export interface CharacterCreationScreenState {
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  sheetPath: string | null;
  steps: CreationStepItem[];
  current: { slug: StepSlug; number: number; title: string } | null;
  previous: { slug: StepSlug; title: string; path: string } | null;
  next: { slug: StepSlug; title: string; path: string } | null;
  content: CreationStepContent | null;
  isContentLoading: boolean;
  preview: CreationPreview | null;
  isSaving: boolean;
  saveError: string | null;
  choose: (groupId: string, optionId: string) => void;
  setMethod: (method: AbilityMethod) => void;
  setBase: (ability: AbilityCode, value: number) => void;
  changeBase: (ability: AbilityCode, delta: 1 | -1) => void;
  rollAbilities: () => void;
  goToStep: (slug: StepSlug) => void;
  saveDraft: () => void;
  finalize: () => void;
  isFinalizing: boolean;
}

function creationOptionsKey(characterId: string, step: CreationStep) {
  return ['characters', 'creation-options', characterId, step] as const;
}

function isOwnerDraft(character: CharacterView | undefined): character is CharacterOwnerView {
  return character?.view === 'owner';
}

function groupLegend(
  step: CreationStep,
  group: ChoiceGroup,
  index: number,
  spells: SpellSummary[],
) {
  const mainGroups: Readonly<Record<string, string>> = {
    species: 'Espèce',
    class: 'Classe',
    background: 'Historique',
  };
  const main = mainGroups[group.id];
  if (main !== undefined) {
    return main;
  }
  if (group.options.every(({ grants }) => grants.every(({ kind }) => kind === 'abilityBonus'))) {
    return 'Bonus de caractéristiques';
  }
  switch (step) {
    case 'species':
      return "Choix lié à l'espèce";
    case 'background':
      return "Choix lié à l'historique";
    case 'proficiencies':
      return 'Compétences de classe';
    case 'equipment':
      return `Équipement, choix ${index + 1}`;
    case 'spells': {
      const levels = new Set(
        group.options.map(({ id }) => spells.find((spell) => spell.id === id)?.level ?? 1),
      );
      return levels.size === 1 && levels.has(0) ? 'Sorts mineurs' : 'Sorts de niveau 1';
    }
    default:
      return 'Choix';
  }
}

function abilityBonusesText(bonuses: readonly { ability: AbilityCode; value: number }[]) {
  return bonuses.length === 0
    ? 'aucun bonus fixe'
    : bonuses.map(({ ability, value }) => `${ABILITY_ABBREVIATIONS[ability]} +${value}`).join(', ');
}

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id) => right.includes(id));
}

export function pointsText(remaining: number): string {
  return remaining > 1 ? `${remaining} points restants` : `${remaining} point restant`;
}

function isAbilityError(error: unknown): boolean {
  return error instanceof ApiError && error.problem.status === 400;
}

export function useCharacterCreation(): CharacterCreationScreenState {
  const { characterId = '', step: stepParam } = useParams();
  const navigate = useNavigate();
  const { characters, srd } = useRepositories();
  const queryClient = useQueryClient();
  const announce = useRouteAnnouncement();
  const animateDice = useDiceAnimation();
  const slug: StepSlug | null = isStepSlug(stepParam) ? stepParam : null;
  const definition = slug === null ? null : stepDefinition(slug);
  const creationStep = definition?.step ?? null;
  const [abilityDraft, setAbilityDraft] = useState<{
    method: AbilityMethod;
    values: AbilityValues | null;
  } | null>(null);
  const [rolledDetails, setRolledDetails] = useState<string[] | null>(null);
  const [pendingChoices, setPendingChoices] = useState<Readonly<Record<string, string[]>>>({});

  const characterQuery = useQuery({
    queryKey: characterQueryKey(characterId),
    queryFn: characterId === '' ? skipToken : () => characters.get(characterId),
  });
  const character = isOwnerDraft(characterQuery.data) ? characterQuery.data : null;
  const isDraft = character?.status === 'draft' && character.creation !== undefined;

  const optionsStep = creationStep ?? 'species';
  const stepOptionsQuery = useQuery({
    queryKey: creationOptionsKey(characterId, optionsStep),
    queryFn: () => characters.getCreationOptions(characterId, optionsStep),
    enabled: isDraft && creationStep !== null,
  });
  const speciesOptionsQuery = useQuery({
    queryKey: creationOptionsKey(characterId, 'species'),
    queryFn: () => characters.getCreationOptions(characterId, 'species'),
    enabled: isDraft && creationStep === 'abilities',
  });
  const speciesListQuery = useQuery({
    queryKey: ['srd', 'species', 'all'],
    queryFn:
      creationStep === 'species' || creationStep === 'abilities'
        ? () => srd.listSpecies({ limit: 100 })
        : skipToken,
  });
  const classListQuery = useQuery({
    queryKey: ['srd', 'classes', 'all'],
    queryFn: creationStep === 'class' ? () => srd.listClasses({ limit: 100 }) : skipToken,
  });
  const chosenSpeciesId = character?.species?.id ?? null;
  const chosenClassId = character?.class?.id ?? null;
  const chosenBackgroundId = character?.background?.id ?? null;
  const speciesDetailQuery = useQuery({
    queryKey: ['srd', 'species', chosenSpeciesId],
    queryFn:
      creationStep === 'species' && chosenSpeciesId !== null
        ? () => srd.getSpecies(chosenSpeciesId)
        : skipToken,
  });
  const classDetailQuery = useQuery({
    queryKey: ['srd', 'classes', chosenClassId],
    queryFn:
      creationStep === 'class' && chosenClassId !== null
        ? () => srd.getClass(chosenClassId)
        : skipToken,
  });
  const backgroundOptionId =
    creationStep === 'background'
      ? (stepOptionsQuery.data?.groups.find(({ id }) => id === 'background')?.options[0]?.id ??
        null)
      : null;
  const backgroundId = chosenBackgroundId ?? backgroundOptionId;
  const backgroundDetailQuery = useQuery({
    queryKey: ['srd', 'backgrounds', backgroundId],
    queryFn:
      creationStep === 'background' && backgroundId !== null
        ? () => srd.getBackground(backgroundId)
        : skipToken,
  });
  const spellListQuery = useQuery({
    queryKey: ['srd', 'spells', chosenClassId],
    queryFn:
      creationStep === 'spells' && chosenClassId !== null
        ? () => srd.listSpells({ classId: chosenClassId, limit: 100 })
        : skipToken,
  });

  useEffect(() => {
    if (slug === null && character !== null && isDraft && character.creation !== undefined) {
      void navigate(
        characterCreationPath(characterId, firstIncompleteSlug(character.creation.completedSteps)),
        { replace: true },
      );
    }
  }, [character, characterId, isDraft, navigate, slug]);

  const updateMutation = useMutation({
    mutationFn: (input: UpdateCreationInput) => characters.updateCreation(characterId, input),
    onSuccess: async (sheet: CharacterOwnerView, input) => {
      queryClient.setQueryData(characterQueryKey(characterId), sheet);
      if (input.abilityAssignment !== undefined) {
        setAbilityDraft(null);
      }
      await queryClient.invalidateQueries({
        queryKey: ['characters', 'creation-options', characterId],
      });
    },
    onSettled: (_sheet, _error, input) => {
      const settled = input.choices ?? [];
      setPendingChoices((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([groupId, optionIds]) =>
            settled.every((choice) => choice.groupId !== groupId || choice.optionIds !== optionIds),
          ),
        ),
      );
    },
  });

  const rollMutation = useMutation({
    mutationFn: () => characters.rollAbilityScores(characterId),
    onSuccess: ({ rolls }) => {
      animateDice(rolls);
      void queryClient.invalidateQueries({
        queryKey: creationOptionsKey(characterId, 'abilities'),
      });
      const details = rolls.map(
        (roll, index) => `Jet ${index + 1} : ${roll.total} (${rollDetail(roll)})`,
      );
      setRolledDetails(details);
      setAbilityDraft({ method: 'roll', values: null });
      announce(`Caractéristiques tirées : ${rolls.map(({ total }) => total).join(', ')}.`);
    },
  });

  const finalizeMutation = useMutation({
    mutationFn: () => characters.finalizeCreation(characterId),
    onSuccess: (sheet) => {
      queryClient.setQueryData(characterQueryKey(characterId), sheet);
      void queryClient.invalidateQueries({ queryKey: ['characters', 'mine'] });
      void navigate(characterSheetPath(characterId));
    },
  });

  const abilityOptions: AbilityOptions | null =
    creationStep === 'abilities' ? (stepOptionsQuery.data?.abilities ?? null) : null;

  const bonuses = useMemo(() => {
    const result: Record<AbilityCode, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    const summary = speciesListQuery.data?.items.find(({ id }) => id === chosenSpeciesId);
    for (const { ability, value } of summary?.abilityBonuses ?? []) {
      result[ability] += value;
    }
    for (const group of speciesOptionsQuery.data?.groups ?? []) {
      for (const option of group.options.filter(({ id }) => group.chosen.includes(id))) {
        for (const grant of option.grants) {
          if (grant.kind === 'abilityBonus') {
            result[grant.ability] += grant.value;
          }
        }
      }
    }
    return result;
  }, [chosenSpeciesId, speciesListQuery.data, speciesOptionsQuery.data]);

  const bonusesReady =
    chosenSpeciesId === null || (speciesListQuery.isSuccess && speciesOptionsQuery.isSuccess);
  const savedMethod = character?.creation?.abilityMethod ?? null;
  const savedValues = useMemo((): AbilityValues | null => {
    const abilities = character?.abilities;
    if (abilities === null || abilities === undefined || !bonusesReady) {
      return null;
    }
    return Object.fromEntries(
      ABILITY_ORDER.map((ability) => [ability, abilities[ability].score - bonuses[ability]]),
    ) as AbilityValues;
  }, [bonuses, bonusesReady, character?.abilities]);

  const method = abilityDraft?.method ?? savedMethod;
  const values =
    abilityDraft?.values ??
    (abilityDraft === null ? savedValues : null) ??
    (method !== null && abilityOptions !== null ? defaultValues(method, abilityOptions) : null);
  const isDirty = abilityDraft !== null;
  const isAbilityValid =
    method !== null && values !== null && abilityOptions !== null
      ? isValidAssignment(method, abilityOptions, values)
      : false;

  const saveAbilities = async (): Promise<'saved' | 'unchanged' | 'invalid' | 'failed'> => {
    if (!isDirty) {
      return 'unchanged';
    }
    if (method === null || values === null || !isAbilityValid) {
      return 'invalid';
    }
    try {
      await updateMutation.mutateAsync({ abilityMethod: method, abilityAssignment: values });
      return 'saved';
    } catch {
      return 'failed';
    }
  };

  const goToStep = (target: StepSlug) => {
    void saveAbilities().then((result) => {
      if (result === 'failed') {
        return;
      }
      if (result === 'invalid') {
        setAbilityDraft(null);
      }
      setRolledDetails(null);
      void navigate(characterCreationPath(characterId, target));
    });
  };

  const choose = (groupId: string, optionId: string) => {
    const group = stepOptionsQuery.data?.groups.find(({ id }) => id === groupId);
    if (group === undefined) {
      return;
    }
    const current = pendingChoices[groupId] ?? group.chosen;
    const optionIds = toggleOption({ ...group, chosen: current }, optionId);
    if (sameIds(optionIds, current)) {
      return;
    }
    setPendingChoices((pending) => ({ ...pending, [groupId]: optionIds }));
    updateMutation.mutate({ choices: [{ groupId, optionIds }] });
  };

  const setMethod = (next: AbilityMethod) => {
    setAbilityDraft({
      method: next,
      values: abilityOptions === null ? null : defaultValues(next, abilityOptions),
    });
  };

  const setBase = (ability: AbilityCode, value: number) => {
    if (method === null || values === null) {
      return;
    }
    const next = assignValue(values, ability, value);
    setAbilityDraft({ method, values: next });
    const swapped = ABILITY_ORDER.find(
      (other) => other !== ability && next[other] !== values[other],
    );
    if (swapped !== undefined) {
      announce(
        `${ABILITY_LABELS[ability]} : ${value} ; ${ABILITY_LABELS[swapped]} passe à ${next[swapped]}.`,
      );
    }
  };

  const changeBase = (ability: AbilityCode, delta: 1 | -1) => {
    if (method !== 'pointBuy' || values === null || abilityOptions === null) {
      return;
    }
    const label = ABILITY_LABELS[ability];
    if (!canChangePointBuy(abilityOptions, values, ability, delta)) {
      const { min, max } = pointBuyRange(abilityOptions);
      announce(
        delta > 0 && values[ability] < max
          ? `Points insuffisants pour augmenter ${label}.`
          : `${label} : ${values[ability]}, ${delta > 0 ? `maximum ${max}` : `minimum ${min}`} en achat de points.`,
      );
      return;
    }
    const next = { ...values, [ability]: values[ability] + delta };
    setAbilityDraft({ method, values: next });
    const remaining = abilityOptions.pointBuyBudget - (pointBuySpent(abilityOptions, next) ?? 0);
    announce(
      `${label} : ${next[ability]}, ${pointsText(remaining)} sur ${abilityOptions.pointBuyBudget}.`,
    );
  };

  const saveDraft = () => {
    void saveAbilities().then((result) => {
      if (result === 'saved' || result === 'unchanged') {
        announce(DRAFT_SAVED_MESSAGE);
      } else if (result === 'invalid') {
        announce(ABILITIES_INCOMPLETE_MESSAGE);
      }
    });
  };

  const steps: CreationStepItem[] = CREATION_STEPS.map((step, index) => {
    const done =
      step.step === null
        ? (character?.creation?.warnings.length ?? 1) === 0
        : (character?.creation?.completedSteps.includes(step.step) ?? false);
    return {
      slug: step.slug,
      number: index + 1,
      title: step.title,
      path: characterCreationPath(characterId, step.slug),
      status: done ? 'done' : 'todo',
      statusLabel: done ? 'terminée' : 'à faire',
      isCurrent: step.slug === slug,
    };
  });

  const content = useMemo((): CreationStepContent | null => {
    if (character === null || slug === null) {
      return null;
    }
    if (slug === 'resume') {
      return { kind: 'summary', warnings: toWarningViews(character.creation?.warnings ?? []) };
    }
    if (creationStep === 'abilities') {
      if (abilityOptions === null || !bonusesReady) {
        return { kind: 'abilities', abilities: null };
      }
      const spent =
        method === 'pointBuy' && values !== null ? pointBuySpent(abilityOptions, values) : null;
      const pool =
        method === 'standardArray'
          ? abilityOptions.standardArray
          : method === 'roll'
            ? (abilityOptions.rolledValues ?? [])
            : [];
      return {
        kind: 'abilities',
        abilities: {
          methods: abilityOptions.methods.map((value) => ({ value, label: METHOD_LABELS[value] })),
          method,
          rows:
            values === null
              ? []
              : ABILITY_ORDER.map((code) => {
                  const total = values[code] + bonuses[code];
                  return {
                    code,
                    label: ABILITY_LABELS[code],
                    abbreviation: ABILITY_ABBREVIATIONS[code],
                    base: values[code],
                    bonus: bonuses[code] === 0 ? '—' : formatSigned(bonuses[code]),
                    total,
                    modifier: formatSigned(Math.floor((total - 10) / 2)),
                    canDecrease:
                      method === 'pointBuy' && canChangePointBuy(abilityOptions, values, code, -1),
                    canIncrease:
                      method === 'pointBuy' && canChangePointBuy(abilityOptions, values, code, 1),
                  };
                }),
          valueOptions: [...new Set(pool)].sort((left, right) => right - left),
          pointsRemaining:
            spent === null
              ? null
              : {
                  remaining: abilityOptions.pointBuyBudget - spent,
                  budget: abilityOptions.pointBuyBudget,
                },
          rolledDetails,
          canRoll: abilityOptions.rolledValues === null,
          isRolling: rollMutation.isPending,
          isDirty,
          isValid: isAbilityValid,
        },
      };
    }
    const options: CreationOptions | undefined = stepOptionsQuery.data;
    if (
      (creationStep === 'proficiencies' ||
        creationStep === 'equipment' ||
        creationStep === 'spells') &&
      character.class === null
    ) {
      return {
        kind: 'prerequisite',
        message: "Choisissez d'abord une classe : cette étape en dépend.",
        slug: 'classe',
        linkLabel: 'Aller à l’étape Classe',
      };
    }
    if (options === undefined || creationStep === null) {
      return null;
    }
    if (options.groups.length === 0) {
      return {
        kind: 'not-applicable',
        message:
          creationStep === 'spells'
            ? `Sans objet : la classe ${character.class?.name ?? ''} ne lance pas de sorts au niveau ${character.level}.`
            : 'Sans objet : aucun choix à faire à cette étape.',
      };
    }
    const spells = spellListQuery.data?.items ?? [];
    const speciesSummaries = speciesListQuery.data?.items ?? [];
    const classSummaries = classListQuery.data?.items ?? [];
    const groups = options.groups.map((group, index): CreationChoiceGroup => {
      const chosen = pendingChoices[group.id] ?? group.chosen;
      const full = group.choose > 1 && chosen.length >= group.choose;
      return {
        id: group.id,
        legend: groupLegend(creationStep, group, index, spells),
        multiple: group.choose > 1,
        remaining: remainingText({ ...group, chosen }),
        options: group.options.map((option) => {
          const selected = chosen.includes(option.id);
          const speciesSummary = speciesSummaries.find(({ id }) => id === option.id);
          const classSummary = classSummaries.find(({ id }) => id === option.id);
          const spell = spells.find(({ id }) => id === option.id);
          let detail: string | null = null;
          if (group.id === 'species' && speciesSummary !== undefined) {
            detail = `Taille ${SIZE_LABELS[speciesSummary.size].toLowerCase()} · ${formatMeters(speciesSummary.speedMeters)} · ${abilityBonusesText(speciesSummary.abilityBonuses)}`;
          } else if (group.id === 'class' && classSummary !== undefined) {
            detail = `Dé de vie ${classSummary.hitDie} · ${classSummary.primaryAbilities.map((ability) => ABILITY_LABELS[ability]).join(' ou ')}`;
          } else if (spell !== undefined) {
            detail = `${spell.level === 0 ? 'Sort mineur' : `Niveau ${spell.level}`} · ${SCHOOL_LABELS[spell.school] ?? spell.school}`;
          }
          return {
            id: option.id,
            label: optionLabel(option),
            detail,
            selected,
            disabled: full && !selected,
          };
        }),
      };
    });
    let detail: CreationDetail | null = null;
    const species = speciesDetailQuery.data;
    const characterClass = classDetailQuery.data;
    const background = backgroundDetailQuery.data;
    if (creationStep === 'species' && species !== undefined) {
      detail = {
        title: species.name,
        items: [
          { term: 'Taille', value: SIZE_LABELS[species.size] },
          { term: 'Vitesse', value: formatMeters(species.speedMeters) },
          { term: 'Bonus de caractéristiques', value: abilityBonusesText(species.abilityBonuses) },
          { term: 'Traits', value: species.traits.map(({ name }) => name).join(', ') || 'Aucun' },
          { term: 'Langues', value: species.languages.map(({ name }) => name).join(', ') },
        ],
        description: species.traits.flatMap(({ name, description }) =>
          description.map((paragraph) => `${name} : ${paragraph}`),
        ),
      };
    } else if (creationStep === 'class' && characterClass !== undefined) {
      const names = (refs: readonly { name: string }[]) =>
        refs.map(({ name }) => name).join(', ') || 'Aucune';
      detail = {
        title: characterClass.name,
        items: [
          { term: 'Dé de vie', value: characterClass.hitDie },
          {
            term: 'Caractéristiques principales',
            value: characterClass.primaryAbilities
              .map((ability) => ABILITY_LABELS[ability])
              .join(', '),
          },
          {
            term: 'Jets de sauvegarde maîtrisés',
            value: characterClass.savingThrows.map((ability) => ABILITY_LABELS[ability]).join(', '),
          },
          { term: 'Armures', value: names(characterClass.proficiencies.armor) },
          { term: 'Armes', value: names(characterClass.proficiencies.weapons) },
          {
            term: 'Sorts',
            value:
              characterClass.spellcasting === null
                ? 'Aucun'
                : `Incantation par ${ABILITY_LABELS[characterClass.spellcasting.ability]}`,
          },
        ],
        description: [],
      };
    } else if (creationStep === 'background' && background !== undefined) {
      const skillNames = new Map(character.skills.map(({ skill }) => [skill.id, skill.name]));
      const skills = background.proficiencies
        .filter(({ kind }) => kind === 'skill')
        .map(({ ref }) => skillNames.get(ref) ?? ref);
      detail = {
        title: background.name,
        items: [
          { term: 'Compétences maîtrisées', value: skills.join(', ') || 'Aucune' },
          {
            term: 'Équipement',
            value: background.equipment
              .map(({ item, quantity }) => `${item.name}${quantity > 1 ? ` ×${quantity}` : ''}`)
              .join(', '),
          },
          { term: 'Capacité', value: background.feature.name },
        ],
        description: [...background.description, ...background.feature.description],
      };
    }
    return { kind: 'choices', groups, detail };
  }, [
    abilityOptions,
    backgroundDetailQuery.data,
    bonuses,
    bonusesReady,
    character,
    classDetailQuery.data,
    classListQuery.data,
    creationStep,
    isAbilityValid,
    isDirty,
    method,
    pendingChoices,
    rollMutation.isPending,
    rolledDetails,
    slug,
    speciesDetailQuery.data,
    speciesListQuery.data,
    spellListQuery.data,
    stepOptionsQuery.data,
    values,
  ]);

  const preview = useMemo((): CreationPreview | null => {
    if (character === null) {
      return null;
    }
    const proficientSaves = character.savingThrows
      .filter(({ proficient }) => proficient)
      .map(
        ({ ability, modifier }) => `${ABILITY_ABBREVIATIONS[ability]} ${formatSigned(modifier)}`,
      );
    const notes: string[] = [];
    if (isDirty) {
      notes.push('Caractéristiques non enregistrées : l’aperçu se met à jour à l’enregistrement.');
    }
    const remaining =
      content?.kind === 'abilities' ? content.abilities?.pointsRemaining?.remaining : undefined;
    if (remaining !== undefined && remaining > 0) {
      notes.push(`Il reste ${remaining} point${remaining > 1 ? 's' : ''} à dépenser.`);
    }
    return {
      name: character.name,
      summary: [characterSummary(character), character.background?.name]
        .filter(Boolean)
        .join(' · '),
      stats: [
        {
          label: 'PV',
          value: character.hitPoints === null ? '—' : String(character.hitPoints.max),
        },
        {
          label: 'CA',
          value: character.armorClass === null ? '—' : String(character.armorClass.value),
        },
        {
          label: 'Initiative',
          value: character.initiative === null ? '—' : formatSigned(character.initiative.value),
        },
        { label: 'Maîtrise', value: formatSigned(character.proficiencyBonus) },
        { label: 'Vitesse', value: character.speed === null ? '—' : formatMeters(character.speed) },
        {
          label: 'Perception passive',
          value:
            character.passivePerception === null ? '—' : String(character.passivePerception.value),
        },
      ],
      savingThrows: proficientSaves.length === 0 ? 'À déterminer' : proficientSaves.join(', '),
      notes,
    };
  }, [character, content, isDirty]);

  const neighbours = slug === null ? { previous: null, next: null } : neighbourSteps(slug);
  const toLink = (step: typeof neighbours.previous) =>
    step === null
      ? null
      : { slug: step.slug, title: step.title, path: characterCreationPath(characterId, step.slug) };

  const loadError =
    characterQuery.isError || stepOptionsQuery.isError ? CREATION_LOAD_ERROR_MESSAGE : null;
  const notDraft =
    characterQuery.data !== undefined && (!isOwnerDraft(characterQuery.data) || !isDraft);

  return {
    isLoading: characterQuery.isPending && characterId !== '',
    error: notDraft ? CREATION_NOT_DRAFT_MESSAGE : loadError,
    retry: () => {
      void characterQuery.refetch();
      void stepOptionsQuery.refetch();
    },
    sheetPath: characterId === '' ? null : characterSheetPath(characterId),
    steps,
    current:
      definition === null || slug === null
        ? null
        : {
            slug,
            number: CREATION_STEPS.findIndex((step) => step.slug === slug) + 1,
            title: definition.title,
          },
    previous: toLink(neighbours.previous),
    next: toLink(neighbours.next),
    content,
    isContentLoading: stepOptionsQuery.isFetching && content === null,
    preview,
    isSaving: updateMutation.isPending,
    saveError: updateMutation.isError
      ? isAbilityError(updateMutation.error) &&
        updateMutation.variables?.abilityAssignment !== undefined
        ? ABILITIES_ERROR_MESSAGE
        : CHOICE_ERROR_MESSAGE
      : rollMutation.isError
        ? ROLL_ABILITIES_ERROR_MESSAGE
        : finalizeMutation.isError
          ? FINALIZE_ERROR_MESSAGE
          : null,
    choose,
    setMethod,
    setBase,
    changeBase,
    rollAbilities: () => {
      if (!rollMutation.isPending) {
        rollMutation.mutate();
      }
    },
    goToStep,
    saveDraft,
    finalize: () => {
      if (!finalizeMutation.isPending) {
        finalizeMutation.mutate();
      }
    },
    isFinalizing: finalizeMutation.isPending,
  };
}
