import type { Action } from '../models/api/schema';

export type AttackReach = 'melee' | 'ranged';
export type AttackRangeStatus = 'inRange' | 'longRange' | 'outOfRange';

export interface AttackRange {
  reach: AttackReach;
  status: AttackRangeStatus;
  detail: string;
}

export type TokenCommand =
  | { kind: 'attack'; actorId: string; actionKey: string; targetId: string }
  | { kind: 'effect'; targetId: string }
  | { kind: 'setHidden'; tokenId: string; hidden: boolean };

export interface TokenMenuItem {
  id: string;
  label: string;
  description: string | null;
  disabled: boolean;
  command: TokenCommand;
}

export interface TokenMenuGroup {
  label: string;
  items: TokenMenuItem[];
}

export interface TokenMenuView {
  tokenId: string;
  title: string;
  note: string | null;
  groups: TokenMenuGroup[];
}

export interface TokenMenuTarget {
  tokenId: string;
  name: string;
  kind: 'character' | 'creature';
  combatantId: string | null;
  hidden: boolean;
}

export interface TokenMenuActor {
  combatantId: string;
  tokenId: string;
  name: string;
  kind: 'character' | 'creature';
  actions: readonly Action[];
}

export interface TokenMenuReactor extends TokenMenuActor {
  distanceMeters: number;
}

export interface TokenMenuInput {
  target: TokenMenuTarget;
  actor: TokenMenuActor | null;
  hasCombat: boolean;
  distanceMeters: number | null;
  reactors?: readonly TokenMenuReactor[];
}

const TOUCH_REACH_METERS = 1.5;

export function formatDistance(meters: number): string {
  return `${meters.toLocaleString('fr-FR')} m`;
}

export function attackRange(action: Action, distanceMeters: number): AttackRange | null {
  const { resolution, range } = action;
  if (resolution.type !== 'attack') {
    return null;
  }
  const distance = formatDistance(distanceMeters);
  if (resolution.kind === 'melee' || resolution.kind === 'meleeSpell') {
    const reach = range.reachMeters ?? range.meters ?? TOUCH_REACH_METERS;
    return distanceMeters <= reach
      ? { reach: 'melee', status: 'inRange', detail: `allonge ${formatDistance(reach)}` }
      : {
          reach: 'melee',
          status: 'outOfRange',
          detail: `hors d'allonge : cible à ${distance}, allonge ${formatDistance(reach)}`,
        };
  }
  const normal = range.meters ?? 0;
  const long = Math.max(normal, range.longMeters ?? normal);
  if (distanceMeters <= normal) {
    return { reach: 'ranged', status: 'inRange', detail: `portée ${formatDistance(normal)}` };
  }
  if (distanceMeters <= long) {
    return {
      reach: 'ranged',
      status: 'longRange',
      detail: `longue portée, avec désavantage : cible à ${distance}`,
    };
  }
  return {
    reach: 'ranged',
    status: 'outOfRange',
    detail: `hors de portée : cible à ${distance}, portée ${formatDistance(long)}`,
  };
}

function attackGroups(
  actor: TokenMenuActor,
  target: TokenMenuTarget & { combatantId: string },
  distanceMeters: number,
): TokenMenuGroup[] {
  const groups: Record<AttackReach, TokenMenuItem[]> = { melee: [], ranged: [] };
  for (const action of actor.actions) {
    const range = attackRange(action, distanceMeters);
    if (range === null) {
      continue;
    }
    groups[range.reach].push({
      id: `attack-${action.key}`,
      label: action.name,
      description: range.detail,
      disabled: range.status === 'outOfRange',
      command: {
        kind: 'attack',
        actorId: actor.combatantId,
        actionKey: action.key,
        targetId: target.combatantId,
      },
    });
  }
  return [
    { label: 'Corps à corps', items: groups.melee },
    { label: 'À distance', items: groups.ranged },
  ].filter(({ items }) => items.length > 0);
}

function reactionGroup(
  reactors: readonly TokenMenuReactor[],
  target: TokenMenuTarget & { combatantId: string },
): TokenMenuGroup[] {
  const items = reactors
    .filter(({ tokenId }) => tokenId !== target.tokenId)
    .flatMap((reactor) =>
      reactor.actions.flatMap((action): TokenMenuItem[] => {
        const range = attackRange(action, reactor.distanceMeters);
        if (range?.reach !== 'melee' || range.status !== 'inRange') {
          return [];
        }
        return [
          {
            id: `reaction-${reactor.combatantId}-${action.key}`,
            label: `${reactor.name} : ${action.name}`,
            description: `réaction, ${range.detail}`,
            disabled: false,
            command: {
              kind: 'attack',
              actorId: reactor.combatantId,
              actionKey: action.key,
              targetId: target.combatantId,
            },
          },
        ];
      }),
    );
  return items.length === 0 ? [] : [{ label: 'Réactions', items }];
}

function attackNote({ target, actor, hasCombat }: TokenMenuInput): string | null {
  if (!hasCombat) {
    return 'Aucun combat en cours : lancez un combat pour attaquer.';
  }
  if (actor === null) {
    return 'Aucun combattant n’a la main.';
  }
  if (actor.kind === 'character') {
    return `C’est le tour de ${actor.name} : son joueur choisit son action.`;
  }
  if (actor.tokenId === target.tokenId) {
    return `C’est le tour de ${actor.name} : ouvrez le menu de sa cible.`;
  }
  if (target.combatantId === null) {
    return `${target.name} ne participe pas au combat.`;
  }
  return null;
}

export function buildTokenMenu(input: TokenMenuInput): TokenMenuView {
  const { target, actor, distanceMeters } = input;
  const note = attackNote(input);
  const attacks =
    note === null && actor !== null && target.combatantId !== null && distanceMeters !== null
      ? attackGroups(actor, { ...target, combatantId: target.combatantId }, distanceMeters)
      : [];
  const reactions =
    input.hasCombat && target.kind === 'character' && target.combatantId !== null
      ? reactionGroup(input.reactors ?? [], { ...target, combatantId: target.combatantId })
      : [];
  const tokenItems: TokenMenuItem[] = [];
  if (target.combatantId !== null) {
    tokenItems.push({
      id: 'effect',
      label: 'Ajouter un effet…',
      description: 'état, dégâts réguliers ou effet libre',
      disabled: false,
      command: { kind: 'effect', targetId: target.combatantId },
    });
  }
  if (target.kind === 'creature') {
    tokenItems.push({
      id: 'hidden',
      label: target.hidden ? 'Montrer aux joueurs' : 'Cacher aux joueurs',
      description: null,
      disabled: false,
      command: { kind: 'setHidden', tokenId: target.tokenId, hidden: !target.hidden },
    });
  }
  return {
    tokenId: target.tokenId,
    title: `Actions sur ${target.name}`,
    note: note ?? (actor === null ? null : `${actor.name} agit : c’est son tour.`),
    groups: [
      ...attacks,
      ...reactions,
      ...(tokenItems.length === 0 ? [] : [{ label: 'Pion', items: tokenItems }]),
    ],
  };
}
