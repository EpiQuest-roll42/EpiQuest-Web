import { getAbilityModifier } from '@lanterne/rules-engine';
import type {
  AbilityCode,
  Action,
  Cost,
  DamageAdjustment,
  Effect,
  Monster,
  MonsterSenses,
  MonsterSpellcasting,
  Range,
  RestPeriod,
  Speeds,
  Targeting,
  ZoneTargeting,
} from '../models/api/schema';
import {
  ABILITY_LABELS,
  SIZE_LABELS,
  conditionLabel,
  creatureTypeLabel,
  damageLabel,
  damageTypeName,
} from './srdLabels';

export interface MonsterSheetDetail {
  term: string;
  value: string;
}

export interface MonsterSheetAbility {
  code: AbilityCode;
  label: string;
  score: number;
  modifier: string;
}

export interface MonsterSheetEntry {
  key: string;
  name: string;
  text: string[];
}

export interface MonsterSheet {
  id: string;
  name: string;
  identity: string;
  combat: MonsterSheetDetail[];
  abilities: MonsterSheetAbility[];
  details: MonsterSheetDetail[];
  traits: MonsterSheetEntry[];
  actions: MonsterSheetEntry[];
  reactions: MonsterSheetEntry[];
  legendaryActions: { intro: string; actions: MonsterSheetEntry[] } | null;
  description: string[];
}

type DamageException = DamageAdjustment['except'][number];

const numberFormat = new Intl.NumberFormat('fr-FR');
const listFormat = new Intl.ListFormat('fr', { type: 'conjunction' });

const ABILITY_CODES: readonly AbilityCode[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

const CHALLENGE_FRACTIONS: Readonly<Record<number, string>> = {
  0.125: '1/8',
  0.25: '1/4',
  0.5: '1/2',
};

const SPEED_LABELS = {
  fly: 'vol',
  swim: 'nage',
  climb: 'escalade',
  burrow: 'fouissement',
} as const satisfies Partial<Record<keyof Speeds, string>>;

const SENSE_LABELS = {
  blindsight: 'vision aveugle',
  darkvision: 'vision dans le noir',
  tremorsense: 'perception des vibrations',
  truesight: 'vision véritable',
} as const satisfies Partial<Record<keyof MonsterSenses, string>>;

const EXCEPTION_LABELS: Record<DamageException, string> = {
  magical: 'non magiques',
  silvered: 'non argentées',
  adamantine: 'non adamantines',
};

const REST_LABELS: Record<RestPeriod, string> = {
  shortRest: 'repos court',
  longRest: 'repos long',
  dawn: 'jour',
};

const ATTACK_LABELS = {
  melee: "Attaque d'arme au corps à corps",
  ranged: "Attaque d'arme à distance",
  meleeSpell: 'Attaque de sort au corps à corps',
  rangedSpell: 'Attaque de sort à distance',
} as const;

const MANUAL_EFFECT_TEXT = 'Effet à résoudre par le MJ.';

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);
}

function isPresent<T>(value: T | null): value is T {
  return value !== null;
}

function meters(value: number): string {
  return `${numberFormat.format(value)} m`;
}

export function formatSigned(value: number): string {
  return value < 0 ? `-${Math.abs(value)}` : `+${value}`;
}

export function formatFormula(formula: string): string {
  return formula.replace(/\s*([+-])\s*/g, ' $1 ').trim();
}

function formatBonus(formula: string): string {
  const value = Number(formula);
  return formula.trim() !== '' && Number.isInteger(value) ? formatSigned(value) : formula;
}

export function formatChallengeRating(challengeRating: number): string {
  return CHALLENGE_FRACTIONS[challengeRating] ?? numberFormat.format(challengeRating);
}

export function formatExperience(xp: number): string {
  return `${numberFormat.format(xp)} PX`;
}

function formatSpeeds(speeds: Speeds): string {
  const others = (Object.keys(SPEED_LABELS) as (keyof typeof SPEED_LABELS)[]).flatMap((mode) => {
    const value = speeds[mode];
    if (value === undefined) {
      return [];
    }
    const hover = mode === 'fly' && speeds.hover === true ? ' (stationnaire)' : '';
    return [`${SPEED_LABELS[mode]} ${meters(value)}${hover}`];
  });
  return [meters(speeds.walk), ...others].join(', ');
}

function formatSenses(senses: MonsterSenses): string {
  const ranges = (Object.keys(SENSE_LABELS) as (keyof typeof SENSE_LABELS)[]).flatMap((sense) => {
    const value = senses[sense];
    return value === undefined ? [] : [`${SENSE_LABELS[sense]} ${meters(value)}`];
  });
  return [...ranges, `Perception passive ${senses.passivePerception}`].join(', ');
}

function formatDamageAdjustments(adjustments: readonly DamageAdjustment[]): string | null {
  if (adjustments.length === 0) {
    return null;
  }
  const groups = new Map<string, { except: DamageException[]; names: string[] }>();
  for (const { damageType, except } of adjustments) {
    const key = except.join(',');
    const group = groups.get(key) ?? { except, names: [] };
    group.names.push(damageTypeName(damageType));
    groups.set(key, group);
  }
  return [...groups.values()]
    .map(({ except, names }) =>
      except.length === 0
        ? names.join(', ')
        : `${listFormat.format(names)} des attaques ${listFormat.format(
            except.map((exception) => EXCEPTION_LABELS[exception]),
          )}`,
    )
    .join(' ; ');
}

function formatCost(cost: readonly Cost[]): string {
  const parts = cost.flatMap((entry) => {
    switch (entry.resource) {
      case 'recharge':
        return [entry.min >= 6 ? 'Recharge 6' : `Recharge ${entry.min}–6`];
      case 'legendary':
        return entry.points > 1 ? [`coûte ${entry.points} actions`] : [];
      case 'uses':
        return typeof entry.count === 'string' ? [`${entry.count}/${REST_LABELS[entry.per]}`] : [];
      default:
        return [];
    }
  });
  return parts.length === 0 ? '' : ` (${parts.join(', ')})`;
}

function formatRange(range: Range): string | null {
  if (range.reachMeters !== undefined) {
    return `allonge ${meters(range.reachMeters)}`;
  }
  if (range.meters !== undefined) {
    return range.longMeters === undefined
      ? `portée ${meters(range.meters)}`
      : `portée ${numberFormat.format(range.meters)}/${meters(range.longMeters)}`;
  }
  switch (range.type) {
    case 'touch':
      return 'contact';
    case 'sight':
      return 'portée à vue';
    case 'unlimited':
      return 'portée illimitée';
    default:
      return null;
  }
}

function formatZone(zone: ZoneTargeting): string {
  const size = meters(zone.sizeMeters);
  switch (zone.shape) {
    case 'sphere':
      return `sphère de ${size} de rayon`;
    case 'cylinder':
      return zone.heightMeters === undefined
        ? `cylindre de ${size} de rayon`
        : `cylindre de ${size} de rayon et ${meters(zone.heightMeters)} de haut`;
    case 'cone':
      return `cône de ${size}`;
    case 'cube':
      return `cube de ${size} d'arête`;
    case 'line':
      return zone.widthMeters === undefined
        ? `ligne de ${size}`
        : `ligne de ${size} sur ${meters(zone.widthMeters)} de large`;
  }
}

function formatTargeting(targeting: Targeting): string | null {
  switch (targeting.type) {
    case 'self':
      return null;
    case 'creatures':
      if (targeting.count === '1') {
        return 'une cible';
      }
      return typeof targeting.count === 'string' ? `${targeting.count} cibles` : 'plusieurs cibles';
    case 'zone':
      return formatZone(targeting);
  }
}

function formatEffect(effect: Effect): string {
  switch (effect.type) {
    case 'damage':
      return `${formatFormula(effect.dice)} ${damageLabel(effect.damageType)}`;
    case 'halfDamage':
      return 'moitié des dégâts';
    case 'healing':
      return `${formatFormula(effect.dice)} points de vie rendus`;
    case 'temporaryHitPoints':
      return `${formatFormula(effect.dice)} points de vie temporaires`;
    case 'condition':
      return `état ${conditionLabel(effect.condition)}`;
    default:
      return 'effet décrit par la règle';
  }
}

function formatEffects(effects: readonly Effect[]): string {
  return effects.length === 0 ? 'aucun effet' : listFormat.format(effects.map(formatEffect));
}

function actionSentences(action: Action): string[] {
  const sentences: string[] = [];
  if (action.activation.trigger) {
    sentences.push(`Déclencheur : ${action.activation.trigger}.`);
  }
  const area = [formatRange(action.range), formatTargeting(action.targeting)].filter(isPresent);
  const { resolution } = action;
  switch (resolution.type) {
    case 'attack':
      sentences.push(
        `${ATTACK_LABELS[resolution.kind]} : ${formatBonus(resolution.bonus)} au toucher${area
          .map((part) => `, ${part}`)
          .join('')}.`,
        `Touché : ${formatEffects(resolution.onHit)}.`,
      );
      if (resolution.onMiss.length > 0) {
        sentences.push(`Raté : ${formatEffects(resolution.onMiss)}.`);
      }
      break;
    case 'save':
      if (area.length > 0) {
        sentences.push(`${capitalize(area.join(', '))}.`);
      }
      sentences.push(
        `Jet de sauvegarde de ${ABILITY_LABELS[resolution.ability]} DD ${resolution.dc}.`,
        `Échec : ${formatEffects(resolution.onFailedSave)}.`,
        `Réussite : ${formatEffects(resolution.onSuccessfulSave)}.`,
      );
      break;
    case 'automatic':
      if (area.length > 0) {
        sentences.push(`${capitalize(area.join(', '))}.`);
      }
      if (resolution.effects.length > 0) {
        sentences.push(`Effet : ${formatEffects(resolution.effects)}.`);
      }
      break;
  }
  return sentences;
}

function toActionEntry(action: Action): MonsterSheetEntry {
  const sentences = actionSentences(action);
  return {
    key: action.key,
    name: `${action.name}${formatCost(action.cost)}`,
    text: [sentences.length === 0 ? MANUAL_EFFECT_TEXT : sentences.join(' ')],
  };
}

function multiattackEntry(monster: Monster): MonsterSheetEntry | null {
  const attacks = monster.multiattack?.attacks ?? [];
  if (attacks.length === 0) {
    return null;
  }
  const total = attacks.reduce((sum, { count }) => sum + count, 0);
  const parts = attacks.map(({ actionKey, count }) => {
    const name = monster.actions.find((action) => action.key === actionKey)?.name ?? actionKey;
    return `${count} × ${name}`;
  });
  return {
    key: 'multiattack',
    name: 'Attaques multiples',
    text: [`${total} attaques par action : ${listFormat.format(parts)}.`],
  };
}

function spellNames(spells: readonly { name: string }[]): string {
  return spells.map(({ name }) => name).join(', ');
}

function spellcastingEntry(spellcasting: MonsterSpellcasting): MonsterSheetEntry {
  const text = [
    `Caractéristique d'incantation : ${ABILITY_LABELS[spellcasting.ability]} (DD ${
      spellcasting.dc
    }, ${formatSigned(spellcasting.attackBonus)} au toucher).`,
  ];
  if (spellcasting.atWill.length > 0) {
    text.push(`À volonté : ${spellNames(spellcasting.atWill)}.`);
  }
  for (const { count, spells } of spellcasting.perDay) {
    text.push(`${count}/jour : ${spellNames(spells)}.`);
  }
  const slots = spellcasting.slots ?? [];
  if (slots.length > 0) {
    text.push(
      `Emplacements de sorts : ${slots
        .map(({ level, count }) => `niveau ${level} (${count})`)
        .join(', ')}.`,
    );
  }
  return { key: 'spellcasting', name: 'Incantation', text };
}

function monsterDetails(monster: Monster): MonsterSheetDetail[] {
  const details: (MonsterSheetDetail | null)[] = [
    monster.savingThrows.length === 0
      ? null
      : {
          term: 'Jets de sauvegarde',
          value: monster.savingThrows
            .map(({ ability, bonus }) => `${ABILITY_LABELS[ability]} ${formatSigned(bonus)}`)
            .join(', '),
        },
    monster.skills.length === 0
      ? null
      : {
          term: 'Compétences',
          value: monster.skills
            .map(({ skill, bonus }) => `${skill.name} ${formatSigned(bonus)}`)
            .join(', '),
        },
    ...(
      [
        ['Vulnérabilités', monster.damageVulnerabilities],
        ['Résistances', monster.damageResistances],
        ['Immunités aux dégâts', monster.damageImmunities],
      ] as const
    ).map(([term, adjustments]) => {
      const value = formatDamageAdjustments(adjustments);
      return value === null ? null : { term, value };
    }),
    monster.conditionImmunities.length === 0
      ? null
      : {
          term: 'Immunités aux états',
          value: monster.conditionImmunities.map(conditionLabel).join(', '),
        },
    { term: 'Sens', value: formatSenses(monster.senses) },
    {
      term: 'Langues',
      value:
        monster.languages.length === 0
          ? 'aucune'
          : monster.languages.map(({ name }) => name).join(', '),
    },
    {
      term: 'Facteur de puissance',
      value: `${formatChallengeRating(monster.challengeRating)} (${formatExperience(monster.xp)})`,
    },
    { term: 'Bonus de maîtrise', value: formatSigned(monster.proficiencyBonus) },
  ];
  return details.filter(isPresent);
}

export function monsterIdentity(monster: Monster): string {
  const subtype = monster.subtype ? ` (${monster.subtype})` : '';
  const size = SIZE_LABELS[monster.size].toLocaleLowerCase('fr');
  return `${creatureTypeLabel(monster.type)}${subtype} de taille ${size}, ${monster.alignment}`;
}

export function toMonsterSheet(monster: Monster): MonsterSheet {
  const armorSource = monster.armorClassSource ? ` (${monster.armorClassSource.name})` : '';
  const multiattack = multiattackEntry(monster);

  return {
    id: monster.id,
    name: monster.name,
    identity: monsterIdentity(monster),
    combat: [
      { term: "Classe d'armure", value: `${monster.armorClass}${armorSource}` },
      {
        term: 'Points de vie',
        value: `${monster.hitPointsAverage} (${formatFormula(monster.hitDice)})`,
      },
      { term: 'Vitesse', value: formatSpeeds(monster.speeds) },
    ],
    abilities: ABILITY_CODES.map((code) => ({
      code,
      label: ABILITY_LABELS[code],
      score: monster.abilities[code],
      modifier: formatSigned(getAbilityModifier(monster.abilities[code])),
    })),
    details: monsterDetails(monster),
    traits: [
      ...monster.traits.map(({ id, name, description }) => ({ key: id, name, text: description })),
      ...(monster.spellcasting ? [spellcastingEntry(monster.spellcasting)] : []),
    ],
    actions: [...(multiattack ? [multiattack] : []), ...monster.actions.map(toActionEntry)],
    reactions: monster.reactions.map(toActionEntry),
    legendaryActions: monster.legendary
      ? {
          intro: `${monster.legendary.perRound} actions légendaires par round, chacune à la fin du tour d'une autre créature.`,
          actions: monster.legendary.actions.map(toActionEntry),
        }
      : null,
    description: monster.description,
  };
}
