import type {
  AbilityCode,
  ActiveEffect,
  CharacterSheetView,
  CharacterView,
  Currency,
  ValueBreakdown,
} from '../models/api/schema';
import { formatSigned } from './monsterSheet';
import { ABILITY_LABELS, conditionLabel } from './srdLabels';

export const CHARACTER_MAX_LEVEL = 5;

export type CharacterViewer = CharacterView['view'];

export type HitPointsKind = 'damage' | 'healing' | 'temporary';

export const HIT_POINTS_AMOUNT_ERROR = 'Saisissez un nombre entier entre 1 et 999.';

export function parseHitPointsAmount(text: string): number | null {
  const trimmed = text.trim();
  const value = Number(trimmed);
  return /^\d+$/.test(trimmed) && value >= 1 && value <= 999 ? value : null;
}

export interface SheetDetail {
  term: string;
  value: string;
}

export interface SheetStat {
  key: string;
  label: string;
  value: string;
  breakdown: string | null;
}

export interface SheetEffect {
  id: string;
  name: string;
  description: string | null;
  duration: string;
  hiddenFromPlayers: boolean;
}

export interface SheetAbility {
  code: AbilityCode;
  label: string;
  abbreviation: string;
  score: number;
  modifier: string;
  save: string;
  saveProficient: boolean;
}

export interface SheetSkill {
  id: string;
  name: string;
  ability: string;
  modifier: string;
  proficient: boolean;
}

export interface SheetSpellcasting {
  ability: string;
  saveDc: number;
  attackBonus: string;
  slots: { level: number; label: string }[];
  spells: string[];
}

export interface SheetFeature {
  id: string;
  name: string;
  source: string;
  level: number;
}

export interface SheetItem {
  id: string;
  name: string;
  quantity: number;
  equipped: boolean;
  weight: string;
}

export interface SheetCoin {
  code: keyof Currency;
  abbreviation: string;
  label: string;
  amount: number;
}

export interface SheetHitPoints {
  current: number;
  max: number;
  temporary: number;
  label: string;
}

export interface PartySheet {
  viewer: 'party';
  id: string;
  name: string;
  summary: string;
  owner: string;
  hitPoints: SheetHitPoints;
  conditions: string[];
}

export interface FullSheet {
  viewer: 'owner' | 'gm';
  id: string;
  name: string;
  isDraft: boolean;
  summary: string;
  identity: SheetDetail[];
  hitPoints: SheetHitPoints | null;
  hitDice: string | null;
  hitDiceRemaining: number;
  deathSaves: string;
  combat: SheetStat[];
  effects: SheetEffect[];
  abilities: SheetAbility[];
  skills: SheetSkill[];
  spellcasting: SheetSpellcasting | null;
  features: SheetFeature[];
  proficiencies: SheetDetail[];
  inventory: SheetItem[];
  carry: string | null;
  currency: SheetCoin[];
  notes: string | null;
}

export type CharacterSheetScreen = PartySheet | FullSheet;

export const ABILITY_ABBREVIATIONS: Record<AbilityCode, string> = {
  str: 'FOR',
  dex: 'DEX',
  con: 'CON',
  int: 'INT',
  wis: 'SAG',
  cha: 'CHA',
};

const ABILITY_ORDER: readonly AbilityCode[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

const COINS: readonly Omit<SheetCoin, 'amount'>[] = [
  { code: 'cp', abbreviation: 'pc', label: 'pièces de cuivre' },
  { code: 'sp', abbreviation: 'pa', label: "pièces d'argent" },
  { code: 'ep', abbreviation: 'pe', label: "pièces d'électrum" },
  { code: 'gp', abbreviation: 'po', label: "pièces d'or" },
  { code: 'pp', abbreviation: 'pp', label: 'pièces de platine' },
];

const numberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

export function formatMeters(meters: number): string {
  return `${numberFormat.format(meters)} m`;
}

export function formatKilograms(kilograms: number): string {
  return `${numberFormat.format(kilograms)} kg`;
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count > 1 ? pluralForm : singular}`;
}

export function characterSummary(
  character: Pick<CharacterView, 'species' | 'class' | 'level'>,
): string {
  return [character.species?.name, character.class?.name, `niveau ${character.level}`]
    .filter(Boolean)
    .join(' · ');
}

export function hitPointsView(hitPoints: {
  current: number;
  max: number;
  temporary: number;
}): SheetHitPoints {
  const temporary =
    hitPoints.temporary > 0 ? `, ${plural(hitPoints.temporary, 'PV temporaire')}` : '';
  return {
    ...hitPoints,
    label: `${hitPoints.current} PV sur ${hitPoints.max}${temporary}`,
  };
}

function breakdownLabels(sheet: CharacterSheetView): (kind: string, ref: string) => string {
  const items = new Map(
    sheet.inventory.flatMap(({ item }) => (item === null ? [] : [[item.id, item.name] as const])),
  );
  const features = new Map(sheet.features.map(({ id, name }) => [id, name] as const));
  const skills = new Map(sheet.skills.map(({ skill }) => [skill.id, skill.name] as const));
  return (kind, ref) => {
    switch (kind) {
      case 'base':
        return 'Base';
      case 'ability':
        return ref in ABILITY_LABELS ? ABILITY_LABELS[ref as AbilityCode] : ref;
      case 'item':
        return items.get(ref) ?? ref;
      case 'feature':
        return features.get(ref) ?? ref;
      case 'proficiency':
        return skills.has(ref) ? `Maîtrise (${skills.get(ref)})` : 'Maîtrise';
      case 'species':
        return sheet.species?.name ?? 'Espèce';
      default:
        return ref;
    }
  };
}

export function formatBreakdown(
  label: string,
  breakdown: ValueBreakdown,
  partLabel: (kind: string, ref: string) => string,
): string {
  const parts = breakdown.parts.map(({ source, value }, index) => {
    const name = partLabel(source.kind, source.ref);
    if (index === 0) {
      return `${name} ${value}`;
    }
    return `${value < 0 ? '−' : '+'} ${name} ${Math.abs(value)}`;
  });
  return `${label} ${breakdown.value} = ${parts.join(' ')}`;
}

function stat(
  key: string,
  label: string,
  breakdown: ValueBreakdown | null,
  format: (value: number) => string,
  partLabel: (kind: string, ref: string) => string,
): SheetStat {
  return {
    key,
    label,
    value: breakdown === null ? '—' : format(breakdown.value),
    breakdown: breakdown === null ? null : formatBreakdown(label, breakdown, partLabel),
  };
}

export function effectName(effect: ActiveEffect['effect']): string {
  switch (effect.type) {
    case 'free':
      return effect.name;
    case 'condition':
      return conditionLabel(effect.condition);
    default:
      return effect.type;
  }
}

export function effectDuration(remainingRounds: number | null): string {
  return remainingRounds === null
    ? "Jusqu'à ce qu'on le retire"
    : `${plural(remainingRounds, 'round')} restant${remainingRounds > 1 ? 's' : ''}`;
}

function toEffect({ id, effect, remainingRounds, hiddenFromPlayers }: ActiveEffect): SheetEffect {
  return {
    id,
    name: effectName(effect),
    description: effect.type === 'free' ? (effect.description ?? null) : null,
    duration: effectDuration(remainingRounds),
    hiddenFromPlayers,
  };
}

function deathSaves({ successes, failures }: { successes: number; failures: number }): string {
  return `${plural(successes, 'réussite')}, ${plural(failures, 'échec')}`;
}

function toFullSheet(sheet: CharacterSheetView): FullSheet {
  const partLabel = breakdownLabels(sheet);
  const savingThrows = new Map(sheet.savingThrows.map((save) => [save.ability, save] as const));
  const identity: SheetDetail[] = [
    { term: 'Historique', value: sheet.background?.name ?? 'À choisir' },
    ...(sheet.subclass === null ? [] : [{ term: 'Sous-classe', value: sheet.subclass.name }]),
    { term: 'Campagne', value: sheet.campaign?.name ?? 'Sans campagne' },
    ...(sheet.view === 'gm' ? [{ term: 'Joueur', value: sheet.owner.username }] : []),
  ];
  const languages = sheet.proficiencies.languages.map(({ name }) => name);
  return {
    viewer: sheet.view,
    id: sheet.id,
    name: sheet.name,
    isDraft: sheet.status === 'draft',
    summary: characterSummary(sheet),
    identity,
    hitPoints: sheet.hitPoints === null ? null : hitPointsView(sheet.hitPoints),
    hitDice:
      sheet.hitDice === null
        ? null
        : `${sheet.hitDice.remaining} sur ${sheet.hitDice.total} (${sheet.hitDice.die})`,
    hitDiceRemaining: sheet.hitDice?.remaining ?? 0,
    deathSaves: deathSaves(sheet.deathSaves),
    combat: [
      stat('armor-class', "Classe d'armure", sheet.armorClass, String, partLabel),
      stat('initiative', 'Initiative', sheet.initiative, formatSigned, partLabel),
      {
        key: 'speed',
        label: 'Vitesse',
        value: sheet.speed === null ? '—' : formatMeters(sheet.speed),
        breakdown: null,
      },
      {
        key: 'proficiency',
        label: 'Bonus de maîtrise',
        value: formatSigned(sheet.proficiencyBonus),
        breakdown: null,
      },
      stat('passive-perception', 'Perception passive', sheet.passivePerception, String, partLabel),
    ],
    effects: sheet.effects.map(toEffect),
    abilities:
      sheet.abilities === null
        ? []
        : ABILITY_ORDER.map((code) => {
            const save = savingThrows.get(code);
            const ability = sheet.abilities?.[code];
            return {
              code,
              label: ABILITY_LABELS[code],
              abbreviation: ABILITY_ABBREVIATIONS[code],
              score: ability?.score ?? 0,
              modifier: formatSigned(ability?.modifier ?? 0),
              save: formatSigned(save?.modifier ?? ability?.modifier ?? 0),
              saveProficient: save?.proficient ?? false,
            };
          }),
    skills: sheet.skills.map(({ skill, ability, modifier, proficient }) => ({
      id: skill.id,
      name: skill.name,
      ability: ABILITY_ABBREVIATIONS[ability],
      modifier: formatSigned(modifier),
      proficient,
    })),
    spellcasting:
      sheet.spellcasting === null
        ? null
        : {
            ability: ABILITY_LABELS[sheet.spellcasting.ability],
            saveDc: sheet.spellcasting.saveDc,
            attackBonus: formatSigned(sheet.spellcasting.attackBonus),
            slots: sheet.spellcasting.slots.map(({ level, max, used }) => ({
              level,
              label: `Niveau ${level} : ${max - used} sur ${max}`,
            })),
            spells: sheet.spellcasting.spells.map(({ name }) => name),
          },
    features: sheet.features.map(({ id, name, source, level }) => ({
      id,
      name,
      source: source.name,
      level,
    })),
    proficiencies: [
      { term: 'Armures', value: sheet.proficiencies.armor.map(({ name }) => name).join(', ') },
      { term: 'Armes', value: sheet.proficiencies.weapons.map(({ name }) => name).join(', ') },
      { term: 'Outils', value: sheet.proficiencies.tools.map(({ name }) => name).join(', ') },
      { term: 'Langues', value: languages.join(', ') },
    ].map(({ term, value }) => ({ term, value: value === '' ? 'Aucune' : value })),
    inventory: sheet.inventory.map(({ id, item, customName, quantity, equipped, weight }) => ({
      id,
      name: item?.name ?? customName ?? 'Objet sans nom',
      quantity,
      equipped,
      weight: formatKilograms(weight),
    })),
    carry:
      sheet.carryWeight === null
        ? null
        : `${formatKilograms(sheet.carryWeight.current)} sur ${formatKilograms(sheet.carryWeight.capacity)}`,
    currency: COINS.map((coin) => ({ ...coin, amount: sheet.currency[coin.code] })),
    notes: sheet.view === 'owner' ? sheet.notes : null,
  };
}

export function toCharacterSheetScreen(character: CharacterView): CharacterSheetScreen {
  if (character.view === 'party') {
    return {
      viewer: 'party',
      id: character.id,
      name: character.name,
      summary: characterSummary(character),
      owner: character.owner.username,
      hitPoints: hitPointsView(character.hitPoints),
      conditions: character.conditions.map(({ name }) => name),
    };
  }
  return toFullSheet(character);
}
