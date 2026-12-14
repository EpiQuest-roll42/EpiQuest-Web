import type { AbilityCode, Size } from '../models/api/schema';

export const SIZE_LABELS: Record<Size, string> = {
  tiny: 'Très petite',
  small: 'Petite',
  medium: 'Moyenne',
  large: 'Grande',
  huge: 'Très grande',
  gargantuan: 'Gigantesque',
};

export const CREATURE_TYPE_LABELS: Readonly<Record<string, string>> = {
  aberration: 'Aberration',
  beast: 'Bête',
  celestial: 'Céleste',
  construct: 'Créature artificielle',
  dragon: 'Dragon',
  elemental: 'Élémentaire',
  fey: 'Fée',
  fiend: 'Fiélon',
  giant: 'Géant',
  humanoid: 'Humanoïde',
  monstrosity: 'Créature monstrueuse',
  ooze: 'Vase',
  plant: 'Plante',
  undead: 'Mort-vivant',
};

export const ABILITY_LABELS: Record<AbilityCode, string> = {
  str: 'Force',
  dex: 'Dextérité',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Sagesse',
  cha: 'Charisme',
};

interface DamageTypeLabel {
  name: string;
  damage: string;
}

const DAMAGE_TYPE_LABELS: Readonly<Record<string, DamageTypeLabel>> = {
  acid: { name: 'acide', damage: "dégâts d'acide" },
  bludgeoning: { name: 'contondant', damage: 'dégâts contondants' },
  cold: { name: 'froid', damage: 'dégâts de froid' },
  fire: { name: 'feu', damage: 'dégâts de feu' },
  force: { name: 'force', damage: 'dégâts de force' },
  lightning: { name: 'foudre', damage: 'dégâts de foudre' },
  necrotic: { name: 'nécrotique', damage: 'dégâts nécrotiques' },
  piercing: { name: 'perforant', damage: 'dégâts perforants' },
  poison: { name: 'poison', damage: 'dégâts de poison' },
  psychic: { name: 'psychique', damage: 'dégâts psychiques' },
  radiant: { name: 'radiant', damage: 'dégâts radiants' },
  slashing: { name: 'tranchant', damage: 'dégâts tranchants' },
  thunder: { name: 'tonnerre', damage: 'dégâts de tonnerre' },
};

export const DAMAGE_TYPE_IDS: readonly string[] = Object.keys(DAMAGE_TYPE_LABELS);

const CONDITION_LABELS: Readonly<Record<string, string>> = {
  blinded: 'aveuglé',
  charmed: 'charmé',
  deafened: 'assourdi',
  exhaustion: 'épuisement',
  frightened: 'effrayé',
  grappled: 'agrippé',
  incapacitated: 'neutralisé',
  invisible: 'invisible',
  paralyzed: 'paralysé',
  petrified: 'pétrifié',
  poisoned: 'empoisonné',
  prone: 'à terre',
  restrained: 'entravé',
  stunned: 'étourdi',
  unconscious: 'inconscient',
};

export function creatureTypeLabel(type: string): string {
  return CREATURE_TYPE_LABELS[type] ?? type;
}

export function damageTypeName(damageType: string): string {
  return DAMAGE_TYPE_LABELS[damageType]?.name ?? damageType;
}

export function damageLabel(damageType: string): string {
  return DAMAGE_TYPE_LABELS[damageType]?.damage ?? `dégâts (${damageType})`;
}

export function conditionLabel(condition: string): string {
  return CONDITION_LABELS[condition] ?? condition;
}
