import type {
  AbilityCode,
  AbilityMethod,
  AbilityOptions,
  ChoiceGroup,
  ChoiceOption,
  CreationStep,
  CreationWarning,
} from '../models/api/schema';
import { ABILITY_ABBREVIATIONS } from './characterSheet';
import { ABILITY_LABELS } from './srdLabels';

export type StepSlug =
  | 'espece'
  | 'classe'
  | 'historique'
  | 'caracteristiques'
  | 'competences'
  | 'equipement'
  | 'sorts'
  | 'resume';

export interface CreationStepDefinition {
  slug: StepSlug;
  step: CreationStep | null;
  title: string;
}

export const CREATION_STEPS: readonly CreationStepDefinition[] = [
  { slug: 'espece', step: 'species', title: 'Espèce' },
  { slug: 'classe', step: 'class', title: 'Classe' },
  { slug: 'historique', step: 'background', title: 'Historique' },
  { slug: 'caracteristiques', step: 'abilities', title: 'Caractéristiques' },
  { slug: 'competences', step: 'proficiencies', title: 'Compétences et maîtrises' },
  { slug: 'equipement', step: 'equipment', title: 'Équipement de départ' },
  { slug: 'sorts', step: 'spells', title: 'Sorts' },
  { slug: 'resume', step: null, title: 'Résumé' },
];

export const ABILITY_ORDER: readonly AbilityCode[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export type AbilityValues = Record<AbilityCode, number>;

export const METHOD_LABELS: Record<AbilityMethod, string> = {
  pointBuy: 'Achat de points',
  standardArray: 'Tableau standard',
  roll: 'Jet de 4d6',
};

export function isStepSlug(value: string | undefined): value is StepSlug {
  return CREATION_STEPS.some(({ slug }) => slug === value);
}

export function stepDefinition(slug: StepSlug): CreationStepDefinition {
  return CREATION_STEPS.find((definition) => definition.slug === slug) ?? CREATION_STEPS[0]!;
}

export function slugForStep(step: CreationStep): StepSlug {
  return CREATION_STEPS.find((definition) => definition.step === step)?.slug ?? 'resume';
}

export function firstIncompleteSlug(completedSteps: readonly CreationStep[]): StepSlug {
  return (
    CREATION_STEPS.find(({ step }) => step !== null && !completedSteps.includes(step))?.slug ??
    'resume'
  );
}

export function neighbourSteps(slug: StepSlug): {
  previous: CreationStepDefinition | null;
  next: CreationStepDefinition | null;
} {
  const index = CREATION_STEPS.findIndex((definition) => definition.slug === slug);
  return {
    previous: CREATION_STEPS[index - 1] ?? null,
    next: CREATION_STEPS[index + 1] ?? null,
  };
}

export function pointBuyCost(options: AbilityOptions, score: number): number | null {
  return options.pointBuyCosts.find((entry) => entry.score === score)?.cost ?? null;
}

export function pointBuySpent(options: AbilityOptions, values: AbilityValues): number | null {
  let total = 0;
  for (const ability of ABILITY_ORDER) {
    const cost = pointBuyCost(options, values[ability]);
    if (cost === null) {
      return null;
    }
    total += cost;
  }
  return total;
}

export function pointBuyRange(options: AbilityOptions): { min: number; max: number } {
  const scores = options.pointBuyCosts.map(({ score }) => score);
  return { min: Math.min(...scores), max: Math.max(...scores) };
}

export function canChangePointBuy(
  options: AbilityOptions,
  values: AbilityValues,
  ability: AbilityCode,
  delta: 1 | -1,
): boolean {
  const next = { ...values, [ability]: values[ability] + delta };
  const spent = pointBuySpent(options, next);
  return spent !== null && spent <= options.pointBuyBudget;
}

export function defaultValues(
  method: AbilityMethod,
  options: AbilityOptions,
): AbilityValues | null {
  if (method === 'pointBuy') {
    const { min } = pointBuyRange(options);
    return { str: min, dex: min, con: min, int: min, wis: min, cha: min };
  }
  const pool = method === 'standardArray' ? options.standardArray : options.rolledValues;
  if (pool === null || pool.length !== ABILITY_ORDER.length) {
    return null;
  }
  const sorted = [...pool].sort((left, right) => right - left);
  return Object.fromEntries(
    ABILITY_ORDER.map((ability, index) => [ability, sorted[index] ?? 0]),
  ) as AbilityValues;
}

export function assignValue(
  values: AbilityValues,
  ability: AbilityCode,
  value: number,
): AbilityValues {
  const current = values[ability];
  const holder = ABILITY_ORDER.find((other) => other !== ability && values[other] === value);
  return {
    ...values,
    [ability]: value,
    ...(holder === undefined ? {} : { [holder]: current }),
  };
}

export function isValidAssignment(
  method: AbilityMethod,
  options: AbilityOptions,
  values: AbilityValues,
): boolean {
  if (method === 'pointBuy') {
    const spent = pointBuySpent(options, values);
    return spent !== null && spent <= options.pointBuyBudget;
  }
  const pool = method === 'standardArray' ? options.standardArray : options.rolledValues;
  if (pool === null) {
    return false;
  }
  const sortedValues = ABILITY_ORDER.map((ability) => values[ability]).sort((a, b) => a - b);
  const sortedPool = [...pool].sort((a, b) => a - b);
  return sortedValues.every((value, index) => value === sortedPool[index]);
}

export function abilityLabel(ability: AbilityCode): string {
  return `${ABILITY_LABELS[ability]} (${ABILITY_ABBREVIATIONS[ability]})`;
}

export function optionLabel(option: ChoiceOption): string {
  return option.grants
    .map((grant) =>
      grant.kind === 'ref'
        ? `${grant.ref.name}${grant.quantity > 1 ? ` ×${grant.quantity}` : ''}`
        : `${ABILITY_LABELS[grant.ability]} +${grant.value}`,
    )
    .join(', ');
}

export function remainingText(group: Pick<ChoiceGroup, 'choose' | 'chosen' | 'options'>): string {
  const target = Math.min(group.choose, group.options.length);
  const remaining = Math.max(0, target - group.chosen.length);
  if (remaining === 0) {
    return target === 1 ? 'Choix fait.' : `${target} choix faits.`;
  }
  const word = remaining > 1 ? 'choix restants' : 'choix restant';
  return `${remaining} ${word} sur ${target}.`;
}

export function toggleOption(group: ChoiceGroup, optionId: string): string[] {
  if (group.choose === 1) {
    return [optionId];
  }
  if (group.chosen.includes(optionId)) {
    return group.chosen.filter((id) => id !== optionId);
  }
  if (group.chosen.length >= group.choose) {
    return group.chosen;
  }
  return [...group.chosen, optionId];
}

const WARNING_TEXTS: Readonly<Record<string, string>> = {
  species_not_chosen: "L'espèce n'est pas complète.",
  class_not_chosen: "La classe n'est pas choisie.",
  background_not_chosen: "L'historique n'est pas complet.",
  abilities_not_assigned: 'Les caractéristiques ne sont pas réparties.',
  proficiencies_not_chosen: 'Des compétences restent à choisir.',
  equipment_not_chosen: "L'équipement de départ n'est pas choisi.",
  spells_not_chosen: 'Des sorts restent à choisir.',
};

const WARNING_STEPS: Readonly<Record<string, StepSlug>> = {
  species_not_chosen: 'espece',
  class_not_chosen: 'classe',
  background_not_chosen: 'historique',
  abilities_not_assigned: 'caracteristiques',
  proficiencies_not_chosen: 'competences',
  equipment_not_chosen: 'equipement',
  spells_not_chosen: 'sorts',
};

export interface CreationWarningView {
  key: string;
  text: string;
  slug: StepSlug;
  stepTitle: string;
}

export function toWarningViews(warnings: readonly CreationWarning[]): CreationWarningView[] {
  const seen = new Set<string>();
  return warnings.flatMap(({ code }) => {
    if (seen.has(code)) {
      return [];
    }
    seen.add(code);
    const slug = WARNING_STEPS[code] ?? 'resume';
    return [
      {
        key: code,
        text: WARNING_TEXTS[code] ?? `Point à vérifier (${code}).`,
        slug,
        stepTitle: stepDefinition(slug).title,
      },
    ];
  });
}
