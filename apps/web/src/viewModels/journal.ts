import type {
  ActionResolutionGm,
  ActionResolutionParty,
  AttackCheck,
  Cell,
  DoorState,
  HealthState,
  JournalEntryGm,
  JournalEntryParty,
  RollContext,
  ResolutionTarget,
  RollResult,
  SaveCheck,
  TargetResult,
  Vertex,
} from '../models/api/schema';
import { cellName, segmentLabel } from './mapEditor';
import { ROLL_VISIBILITY_LABELS, rollDetail } from './rollResult';
import { conditionLabel, damageLabel } from './srdLabels';

export type JournalKind =
  | 'roll'
  | 'turn'
  | 'combatStart'
  | 'combatEnd'
  | 'action'
  | 'turnEffect'
  | 'undone'
  | 'cancelled'
  | 'move'
  | 'door'
  | 'correction';

export interface JournalLine {
  key: string;
  kind: JournalKind;
  text: string;
  title: string;
  details: string[];
  dateTime: string;
  time: string;
  gmOnly: boolean;
  undoActionId: string | null;
}

export interface JournalGroup {
  key: string;
  title: string;
  dateTime: string | null;
  time: string | null;
  lines: JournalLine[];
}

export const JOURNAL_OUT_OF_COMBAT = 'Hors combat';
export const JOURNAL_EARLIER = 'Plus tôt';

const timeFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

export const ROLL_CONTEXT_TITLES: Record<RollContext['type'], string> = {
  free: 'Jet libre',
  skill: 'Test de compétence',
  ability: 'Test de caractéristique',
  save: 'Jet de sauvegarde',
  death: 'Jet contre la mort',
  abilityScore: 'Tirage de caractéristique',
  initiative: 'Initiative',
  attack: 'Attaque',
  damage: 'Dégâts',
  concentration: 'Concentration',
  recharge: 'Recharge',
  hitPoints: 'Points de vie',
  healing: 'Soins',
};

export const TARGET_RESULT_LABELS: Record<TargetResult, string> = {
  hit: 'touché',
  miss: 'raté',
  saved: 'sauvegarde réussie',
  failed: 'sauvegarde ratée',
  none: 'affecté',
};

export const HEALTH_LABELS: Record<HealthState, string> = {
  unharmed: 'indemne',
  wounded: 'blessé',
  down: 'à terre',
};

export function rollTitle(roll: Pick<RollResult, 'context'>): string {
  return roll.context === null ? 'Jet libre' : ROLL_CONTEXT_TITLES[roll.context.type];
}

function rollHeadline(roll: RollResult): string {
  const who = roll.character?.name ?? roll.roller.username;
  return `${who} · ${rollTitle(roll)} : ${roll.expression} = ${roll.total}`;
}

export function rollSentence(roll: RollResult): string {
  return `${rollHeadline(roll)} (${rollDetail(roll)}), ${ROLL_VISIBILITY_LABELS[roll.visibility]}.`;
}

interface LineContent {
  kind: JournalKind;
  text: string;
  title?: string;
  details?: string[];
}

function line(
  entry: { id: string; createdAt: string },
  { kind, text, title, details = [] }: LineContent,
  gmOnly = false,
): JournalLine {
  return {
    key: entry.id,
    kind,
    text,
    title: title ?? text,
    details,
    dateTime: entry.createdAt,
    time: timeFormat.format(new Date(entry.createdAt)),
    gmOnly,
    undoActionId: null,
  };
}

function rollLine(entry: { id: string; createdAt: string; roll: RollResult }, gmOnly = false) {
  const { roll } = entry;
  return line(
    entry,
    {
      kind: 'roll',
      text: rollSentence(roll),
      title: rollHeadline(roll),
      details: [
        `Dés : ${rollDetail(roll)}`,
        ...(roll.visibility === 'public' ? [] : [ROLL_VISIBILITY_LABELS[roll.visibility]]),
      ],
    },
    gmOnly,
  );
}

export function groupJournal(lines: readonly JournalLine[]): JournalGroup[] {
  const groups: JournalGroup[] = [];
  let pending: JournalLine[] = [];
  for (const entry of lines) {
    if (entry.kind === 'turn') {
      groups.push({
        key: entry.key,
        title: entry.title,
        dateTime: entry.dateTime,
        time: entry.time,
        lines: pending,
      });
      pending = [];
      continue;
    }
    if (entry.kind === 'combatEnd' && pending.length > 0) {
      groups.push({
        key: `${entry.key}-after`,
        title: JOURNAL_OUT_OF_COMBAT,
        dateTime: null,
        time: null,
        lines: pending,
      });
      pending = [];
    }
    pending.push(entry);
  }
  if (pending.length > 0) {
    groups.push({
      key: `${pending[0]?.key ?? 'journal'}-earlier`,
      title: JOURNAL_EARLIER,
      dateTime: null,
      time: null,
      lines: pending,
    });
  }
  return groups;
}

function turnLine(entry: { id: string; createdAt: string; round: number }, name: string) {
  return line(entry, {
    kind: 'turn',
    text: `Round ${entry.round} : au tour de ${name}.`,
    title: `Round ${entry.round} · Tour de ${name}`,
  });
}

export function tokenMovedSentence(entry: { tokenName: string; from: Cell; to: Cell }): string {
  return `${entry.tokenName} se déplace de ${cellName(entry.from)} à ${cellName(entry.to)}.`;
}

export function doorChangedSentence(entry: {
  from: Vertex;
  to: Vertex;
  state: DoorState;
  secret?: boolean;
}): string {
  const door = entry.secret === true ? 'Porte secrète' : 'Porte';
  return `${door} ${entry.state === 'open' ? 'ouverte' : 'fermée'} ${segmentLabel(entry)}.`;
}

function partyTargets(resolution: ActionResolutionParty): string[] {
  return resolution.targets.map((target) =>
    target.kind === 'creature'
      ? `${target.name} : ${TARGET_RESULT_LABELS[target.result]}, ${HEALTH_LABELS[target.healthState]}`
      : `${target.name} : ${TARGET_RESULT_LABELS[target.result]}, ${target.damageTaken} dégâts`,
  );
}

function partyAction(resolution: ActionResolutionParty): string {
  const targets = resolution.targets.map((target) =>
    target.kind === 'creature'
      ? `${target.name} ${TARGET_RESULT_LABELS[target.result]} (${HEALTH_LABELS[target.healthState]})`
      : `${target.name} ${TARGET_RESULT_LABELS[target.result]}, ${target.damageTaken} dégâts`,
  );
  const damage = resolution.damageRolls.map((roll) => `${roll.total} dégâts`).join(', ');
  return [
    `${resolution.actorName} · ${resolution.sourceName}`,
    damage === '' ? null : damage,
    targets.length === 0 ? null : targets.join(' ; '),
  ]
    .filter(Boolean)
    .join(' : ');
}

function partyActionLine(
  entry: { id: string; createdAt: string; resolution: ActionResolutionParty },
  kind: 'action' | 'undone',
): JournalLine {
  const { resolution } = entry;
  const prefix = kind === 'undone' ? 'Action défaite : ' : '';
  const damage = resolution.damageRolls.map((roll) => roll.total).join(' + ');
  return line(entry, {
    kind,
    text: `${prefix}${partyAction(resolution)}.`,
    title: `${prefix}${resolution.actorName} · ${resolution.sourceName}`,
    details: [...(damage === '' ? [] : [`Dégâts lancés : ${damage}`]), ...partyTargets(resolution)],
  });
}

export function partyJournalLines(entries: readonly JournalEntryParty[]): JournalLine[] {
  return entries.map((entry) => {
    switch (entry.type) {
      case 'roll':
        return rollLine(entry);
      case 'turnStart':
        return turnLine(entry, entry.actorName);
      case 'combatStart':
        return line(entry, { kind: 'combatStart', text: 'Le combat commence.' });
      case 'combatEnd':
        return line(entry, { kind: 'combatEnd', text: 'Le combat est terminé.' });
      case 'action':
        return partyActionLine(entry, 'action');
      case 'actionUndone':
        return partyActionLine(entry, 'undone');
      case 'tokenMoved':
        return line(entry, { kind: 'move', text: tokenMovedSentence(entry) });
      case 'doorChanged':
        return line(entry, { kind: 'door', text: doorChangedSentence(entry) });
    }
  });
}

export function gmActionSentence(
  resolution: ActionResolutionGm,
  combatantName: (combatantId: string) => string,
): string {
  const actor = resolution.actor === null ? 'Le MJ' : combatantName(resolution.actor);
  const targets = resolution.targets
    .filter(({ included }) => included)
    .map((target) => {
      const damage = target.outcomes.reduce(
        (total, outcome) => total + (outcome.type === 'damage' ? outcome.final : 0),
        0,
      );
      const effects = target.outcomes.flatMap((outcome) =>
        outcome.type === 'effect' ? [effectLabel(outcome.effect.effect)] : [],
      );
      const parts = [
        target.check === null ? null : `${target.check.roll.total} au dé`,
        damage > 0 ? `${damage} dégâts` : null,
        effects.length > 0 ? effects.join(', ') : null,
        `PV ${target.hitPointsBefore.current} → ${target.hitPointsAfter.current}`,
      ].filter(Boolean);
      return `${combatantName(target.combatantId)} (${parts.join(', ')})`;
    });
  return `${actor} · ${resolution.source.name}${targets.length === 0 ? '' : ` : ${targets.join(' ; ')}`}`;
}

function checkDetail(check: ResolutionTarget['check']): string | null {
  if (check === null) {
    return null;
  }
  const read = check as Partial<Omit<AttackCheck, 'kind'> & Omit<SaveCheck, 'kind'>>;
  if (read.armorClass !== undefined) {
    const result = read.critical === true ? 'critique' : read.hit === true ? 'touché' : 'raté';
    return `${result} (${check.roll.total} contre CA ${read.armorClass})`;
  }
  if (read.dc !== undefined) {
    const result = read.success === true ? 'sauvegarde réussie' : 'sauvegarde ratée';
    return `${result} (${check.roll.total} contre DD ${read.dc})`;
  }
  return `${check.roll.total} au dé`;
}

function gmTargetDetails(
  resolution: ActionResolutionGm,
  combatantName: (combatantId: string) => string,
): string[] {
  return resolution.targets
    .filter(({ included }) => included)
    .map((target) => {
      const parts = [
        checkDetail(target.check),
        ...target.outcomes.map((outcome) =>
          outcome.type === 'damage'
            ? `${outcome.final} ${damageLabel(outcome.damageType)}`
            : outcome.type === 'healing'
              ? `${outcome.amount} PV rendus`
              : effectLabel(outcome.effect.effect),
        ),
        `PV ${target.hitPointsBefore.current} → ${target.hitPointsAfter.current}`,
      ].filter((part): part is string => part !== null);
      return `${combatantName(target.combatantId)} : ${parts.join(', ')}`;
    });
}

function gmActionLine(
  entry: { id: string; createdAt: string; resolution: ActionResolutionGm },
  kind: 'action' | 'undone' | 'cancelled',
  combatantName: (combatantId: string) => string,
  gmOnly = false,
): JournalLine {
  const { resolution } = entry;
  const prefix =
    kind === 'undone' ? 'Action défaite : ' : kind === 'cancelled' ? 'Action annulée : ' : '';
  const actor =
    resolution.source.kind === 'turnEffect'
      ? 'Effet de tour'
      : resolution.actor === null
        ? 'Le MJ'
        : combatantName(resolution.actor);
  return line(
    entry,
    {
      kind: kind === 'action' && resolution.source.kind === 'turnEffect' ? 'turnEffect' : kind,
      text: `${prefix}${gmActionSentence(resolution, combatantName)}.`,
      title: `${prefix}${actor} · ${resolution.source.name}`,
      details: gmTargetDetails(resolution, combatantName),
    },
    gmOnly,
  );
}

export function effectLabel(
  effect: { type: string; name?: string; condition?: string },
  conditionNames: ReadonlyMap<string, string> = new Map(),
): string {
  if (effect.type === 'free' && effect.name !== undefined) {
    return effect.name;
  }
  if (effect.type === 'condition' && effect.condition !== undefined) {
    return conditionNames.get(effect.condition) ?? conditionLabel(effect.condition);
  }
  return effect.type;
}

export function gmJournalLines(
  entries: readonly JournalEntryGm[],
  combatantName: (combatantId: string) => string,
  undoableCombatId: string | null = null,
): JournalLine[] {
  const undone = new Set(
    entries.flatMap((entry) => (entry.type === 'actionUndone' ? [entry.resolution.id] : [])),
  );
  return entries.map((entry) => {
    switch (entry.type) {
      case 'roll':
        return rollLine(entry, entry.roll.visibility !== 'public');
      case 'turnStart':
        return turnLine(entry, combatantName(entry.combatantId));
      case 'combatStart':
        return line(entry, { kind: 'combatStart', text: 'Le combat commence.' });
      case 'combatEnd':
        return line(entry, { kind: 'combatEnd', text: 'Le combat est terminé.' });
      case 'action': {
        const applied = gmActionLine(entry, 'action', combatantName);
        const canUndo =
          entry.resolution.combatId === undoableCombatId && !undone.has(entry.resolution.id);
        return canUndo ? { ...applied, undoActionId: entry.resolution.id } : applied;
      }
      case 'actionUndone':
        return gmActionLine(entry, 'undone', combatantName);
      case 'actionCancelled':
        return gmActionLine(entry, 'cancelled', combatantName, true);
      case 'manualCorrection':
        return line(
          entry,
          { kind: 'correction', text: `Correction manuelle (${entry.route}).` },
          true,
        );
      case 'tokenMoved':
        return line(entry, { kind: 'move', text: tokenMovedSentence(entry) }, entry.hidden);
      case 'doorChanged':
        return line(
          entry,
          { kind: 'door', text: doorChangedSentence(entry) },
          entry.secret && entry.state === 'closed',
        );
    }
  });
}
