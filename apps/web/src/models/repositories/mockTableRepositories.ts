import type {
  ActionResolutionGm,
  ActiveEffect,
  CombatantGm,
  AddEffectInput,
  DamageOutcome,
  DocumentGm,
  HitPoints,
  HitPointsSnapshot,
  Id,
  ProposeActionInput,
  ResolutionOutcome,
  ResolutionTarget,
  RollInput,
  RollResult,
  TokenGm,
} from '../api/schema';
import type { CampaignSessionRepository } from './CampaignSessionRepository';
import type { CombatRepository } from './CombatRepository';
import type { DiceRepository } from './DiceRepository';
import type { DocumentRepository } from './DocumentRepository';
import type { JournalRepository } from './JournalRepository';
import type {
  CampaignRecordRepository,
  GmNoteRepository,
  LocationRepository,
  NpcRepository,
  QuestRepository,
} from './PreparationRepository';
import type { SceneRepository } from './SceneRepository';
import { clone, mockApiError, paginate } from './mockApi';
import { createMockRollResult } from './mockDice';
import { MOCK_MONSTERS } from './mockMonsters';
import {
  MOCK_TABLE_USER,
  combatantToken,
  createMockTableState,
  gmScene,
  isRollVisibleTo,
  nextTableId,
  openSession,
  partyScene,
  projectDocuments,
  projectJournal,
  type MockCampaignTable,
  type MockTableState,
  type TargetCheck,
} from './mockTableState';

function now(): string {
  return new Date().toISOString();
}

function getTable(state: MockTableState, campaignId: string, instance: string): MockCampaignTable {
  const table = state.tables.get(campaignId);
  if (table === undefined) {
    throw mockApiError(404, 'The requested campaign was not found.', instance);
  }
  return table;
}

function requireGm(table: MockCampaignTable, instance: string): void {
  if (table.viewerRole !== 'gm') {
    throw mockApiError(403, 'Only the game master can do this.', instance);
  }
}

function required(field: string, value: string | undefined, instance: string): void {
  if (value !== undefined && value.trim() === '') {
    throw mockApiError(400, `The ${field} is required.`, instance, [{ field, code: 'required' }]);
  }
}

export function createMockSceneRepository(state = createMockTableState()): SceneRepository {
  return {
    async getScene(campaignId) {
      const table = getTable(state, campaignId, `/campaigns/${campaignId}/scene`);
      return clone(table.viewerRole === 'gm' ? gmScene(table) : partyScene(table));
    },

    async setActiveMap(campaignId, input) {
      const instance = `/campaigns/${campaignId}/scene`;
      const table = getTable(state, campaignId, instance);
      requireGm(table, instance);
      if (input.mapId === null) {
        table.map = null;
        return clone(gmScene(table));
      }
      const map = table.maps.find(({ id }) => id === input.mapId);
      if (map === undefined) {
        throw mockApiError(404, 'The requested map was not found.', instance);
      }
      table.map = map;
      return clone(gmScene(table));
    },
  };
}

export function createMockCampaignSessionRepository(
  state = createMockTableState(),
): CampaignSessionRepository {
  return {
    async listSessions(campaignId, params) {
      const instance = `/campaigns/${campaignId}/sessions`;
      return paginate(getTable(state, campaignId, instance).sessions, params, instance);
    },

    async startSession(campaignId) {
      const instance = `/campaigns/${campaignId}/sessions`;
      const table = getTable(state, campaignId, instance);
      requireGm(table, instance);
      if (openSession(table) !== null) {
        throw mockApiError(409, 'A session is already open.', instance, [
          { field: 'session', code: 'session_already_open' },
        ]);
      }
      const session = {
        id: nextTableId(state),
        number: Math.max(0, ...table.sessions.map(({ number }) => number)) + 1,
        startedAt: now(),
        endedAt: null,
      };
      table.sessions.unshift(session);
      return clone(session);
    },

    async endSession(campaignId) {
      const instance = `/campaigns/${campaignId}/sessions/current/end`;
      const table = getTable(state, campaignId, instance);
      requireGm(table, instance);
      const session = openSession(table);
      if (session === null) {
        throw mockApiError(409, 'No session is open.', instance, [
          { field: 'session', code: 'no_open_session' },
        ]);
      }
      session.endedAt = now();
      return clone(session);
    },
  };
}

export function createMockJournalRepository(state = createMockTableState()): JournalRepository {
  return {
    async listJournal(campaignId, params) {
      const instance = `/campaigns/${campaignId}/journal`;
      const table = getTable(state, campaignId, instance);
      const current = openSession(table);
      const bySession = <T extends { sessionId: string | null }>(entries: T[]) =>
        entries.filter(
          (entry) =>
            (params?.sessionId === undefined || entry.sessionId === params.sessionId) &&
            (params?.session !== 'current' || (current !== null && entry.sessionId === current.id)),
        );
      if (table.viewerRole === 'gm') {
        return { view: 'gm', ...paginate(bySession(table.journal), params, instance) };
      }
      return {
        view: 'party',
        ...paginate(bySession(projectJournal(table, MOCK_TABLE_USER)), params, instance),
      };
    },
  };
}

function findDocument(
  state: MockTableState,
  documentId: string,
  instance: string,
): { table: MockCampaignTable; document: DocumentGm } {
  for (const table of state.tables.values()) {
    const document = table.documents.find(({ id }) => id === documentId);
    if (document !== undefined) {
      if (table.viewerRole !== 'gm' && !document.revealed) {
        break;
      }
      requireGm(table, instance);
      return { table, document };
    }
  }
  throw mockApiError(404, 'The requested document was not found.', instance);
}

export function createMockDocumentRepository(state = createMockTableState()): DocumentRepository {
  return {
    async listDocuments(campaignId, params) {
      const instance = `/campaigns/${campaignId}/documents`;
      const table = getTable(state, campaignId, instance);
      if (table.viewerRole === 'gm') {
        return { view: 'gm', ...paginate(table.documents, params, instance) };
      }
      return { view: 'party', ...paginate(projectDocuments(table.documents), params, instance) };
    },

    async createDocument(campaignId, input) {
      const instance = `/campaigns/${campaignId}/documents`;
      const table = getTable(state, campaignId, instance);
      requireGm(table, instance);
      required('title', input.title, instance);
      if (input.kind === 'text') {
        required('body', input.body, instance);
      }
      const document: DocumentGm = {
        view: 'gm',
        id: nextTableId(state),
        title: input.title.trim(),
        kind: input.kind,
        body: input.kind === 'text' ? input.body : null,
        image: null,
        gmNotes: input.gmNotes ?? '',
        revealed: false,
        revealedAt: null,
      };
      table.documents.unshift(document);
      return clone(document);
    },

    async updateDocument(documentId, input) {
      const instance = `/documents/${documentId}`;
      const { document } = findDocument(state, documentId, instance);
      required('title', input.title, instance);
      Object.assign(document, {
        ...(input.title === undefined ? {} : { title: input.title.trim() }),
        ...(input.body === undefined || document.kind !== 'text' ? {} : { body: input.body }),
        ...(input.gmNotes === undefined ? {} : { gmNotes: input.gmNotes }),
      });
      return clone(document);
    },

    async deleteDocument(documentId) {
      const { table } = findDocument(state, documentId, `/documents/${documentId}`);
      table.documents = table.documents.filter(({ id }) => id !== documentId);
      if (table.shownDocumentId === documentId) {
        table.shownDocumentId = null;
      }
    },

    async revealDocument(documentId) {
      const { document } = findDocument(state, documentId, `/documents/${documentId}/reveal`);
      if (!document.revealed) {
        document.revealed = true;
        document.revealedAt = now();
      }
      return clone(document);
    },

    async hideDocument(documentId) {
      const { table, document } = findDocument(state, documentId, `/documents/${documentId}/hide`);
      document.revealed = false;
      document.revealedAt = null;
      if (table.shownDocumentId === documentId) {
        table.shownDocumentId = null;
      }
      return clone(document);
    },

    async showDocumentOnDisplay(campaignId, input) {
      const instance = `/campaigns/${campaignId}/scene/document`;
      const table = getTable(state, campaignId, instance);
      requireGm(table, instance);
      if (input.documentId !== null) {
        const document = table.documents.find(({ id }) => id === input.documentId);
        if (document === undefined) {
          throw mockApiError(404, 'The requested document was not found.', instance);
        }
        if (!document.revealed) {
          throw mockApiError(409, 'Reveal the document first.', instance, [
            { field: 'documentId', code: 'document_not_revealed' },
          ]);
        }
      }
      table.shownDocumentId = input.documentId;
      return clone(gmScene(table));
    },
  };
}

function findRoll(state: MockTableState, rollId: string): RollResult | null {
  for (const table of state.tables.values()) {
    const found = table.rolls.find(({ id }) => id === rollId);
    if (found !== undefined) {
      return isRollVisibleTo(found, MOCK_TABLE_USER, table.viewerRole === 'gm') ? found : null;
    }
  }
  return null;
}

export function createMockTableDiceRepository(state = createMockTableState()): DiceRepository {
  return {
    async roll(input: RollInput) {
      const campaignId = input.campaignId ?? null;
      if (campaignId === null) {
        if (input.visibility !== undefined && input.visibility !== 'private') {
          throw mockApiError(400, 'Personal rolls must be private.', '/rolls', [
            { field: 'visibility', code: 'invalid_value' },
          ]);
        }
        return {
          ...createMockRollResult(input.expression, {
            advantage: input.advantage,
            id: null,
            visibility: 'private',
          }),
          roller: MOCK_TABLE_USER,
        };
      }
      const table = getTable(state, campaignId, '/rolls');
      const visibility = input.visibility ?? 'public';
      if (visibility === 'hidden' && table.viewerRole !== 'gm') {
        throw mockApiError(400, 'Only the game master can roll hidden dice.', '/rolls', [
          { field: 'visibility', code: 'invalid_value' },
        ]);
      }
      const character =
        input.characterId === undefined ? undefined : table.characters.get(input.characterId);
      const session = openSession(table);
      const result: RollResult = {
        ...createMockRollResult(input.expression, {
          advantage: input.advantage,
          id: nextTableId(state),
          visibility,
          character: character === undefined ? null : { id: character.id, name: character.name },
          campaignId,
          sessionId: session?.id ?? null,
          context: { type: 'free', ref: null },
        }),
        roller: MOCK_TABLE_USER,
      };
      table.rolls.unshift(result);
      table.journal.unshift({
        type: 'roll',
        id: nextTableId(state),
        sessionId: result.sessionId,
        createdAt: result.createdAt,
        roll: result,
      });
      return clone(result);
    },

    async get(rollId) {
      const found = findRoll(state, rollId);
      if (found === null) {
        throw mockApiError(404, 'The requested roll was not found.', `/rolls/${rollId}`);
      }
      return clone(found);
    },

    async listCampaignRolls(campaignId, params) {
      const instance = `/campaigns/${campaignId}/rolls`;
      const table = getTable(state, campaignId, instance);
      const current = openSession(table);
      const rolls = table.rolls.filter(
        (entry) =>
          isRollVisibleTo(entry, MOCK_TABLE_USER, table.viewerRole === 'gm') &&
          (params?.characterId === undefined || entry.character?.id === params.characterId) &&
          (params?.sessionId === undefined || entry.sessionId === params.sessionId) &&
          (params?.session !== 'current' || (current !== null && entry.sessionId === current.id)),
      );
      return paginate(rolls, params, instance);
    },
  };
}

function findCombat(state: MockTableState, combatId: string, instance: string) {
  for (const table of state.tables.values()) {
    if (table.combat?.id === combatId) {
      requireGm(table, instance);
      return { table, combat: table.combat };
    }
  }
  throw mockApiError(404, 'The requested combat was not found.', instance);
}

function naturalDie(rollResult: RollResult): number | null {
  const term = rollResult.terms.find((candidate) => candidate.kind === 'dice');
  if (term === undefined || term.kind !== 'dice') {
    return null;
  }
  return term.dice.find(({ kept }) => kept)?.value ?? null;
}

function afterDamage(before: HitPointsSnapshot, amount: number): HitPointsSnapshot {
  const absorbed = Math.min(before.temporary, amount);
  return {
    temporary: before.temporary - absorbed,
    current: Math.max(0, before.current - (amount - absorbed)),
  };
}

function hitPointsOf(table: MockCampaignTable, token: TokenGm): HitPointsSnapshot {
  const hitPoints =
    token.kind === 'creature'
      ? token.hitPoints
      : (table.characters.get(token.characterId)?.hitPoints ?? null);
  return { current: hitPoints?.current ?? 0, temporary: hitPoints?.temporary ?? 0 };
}

function armorClassOf(table: MockCampaignTable, token: TokenGm): number {
  if (token.kind === 'character') {
    return table.characters.get(token.characterId)?.armorClass ?? 10;
  }
  return MOCK_MONSTERS.find(({ id }) => id === token.monster.id)?.armorClass ?? 10;
}

function totalDamage(outcomes: readonly ResolutionOutcome[]): number {
  return outcomes.reduce(
    (total, outcome) => total + (outcome.type === 'damage' ? outcome.final : 0),
    0,
  );
}

function withHitPoints(target: ResolutionTarget): ResolutionTarget {
  return {
    ...target,
    hitPointsAfter: afterDamage(target.hitPointsBefore, totalDamage(target.outcomes)),
  };
}

function effectOutcomes(
  state: MockTableState,
  actionId: Id,
  effects: readonly AddEffectInput[],
): ResolutionOutcome[] {
  return effects.map((input) => {
    const effect: ActiveEffect = {
      id: nextTableId(state),
      effect: input.effect,
      source: { kind: 'action', id: actionId },
      remainingRounds: input.remainingRounds ?? null,
      hiddenFromPlayers: input.hiddenFromPlayers,
    };
    return { type: 'effect', effect };
  });
}

function badSource(instance: string, detail: string): never {
  throw mockApiError(400, detail, instance, [{ field: 'source', code: 'invalid_value' }]);
}

function resolveTargets(
  state: MockTableState,
  table: MockCampaignTable,
  actionId: Id,
  input: ProposeActionInput,
  instance: string,
): ResolutionTarget[] {
  const targetIds = input.targetCombatantIds ?? [];
  if (targetIds.length === 0) {
    throw mockApiError(400, 'Choose at least one target.', instance, [
      { field: 'targetCombatantIds', code: 'required' },
    ]);
  }
  const actor =
    input.actorCombatantId === undefined || input.actorCombatantId === null
      ? null
      : combatantToken(table, input.actorCombatantId);
  return targetIds.map((combatantId): ResolutionTarget => {
    const token = combatantToken(table, combatantId);
    if (token === null) {
      throw mockApiError(404, 'The requested target was not found.', instance);
    }
    const before = hitPointsOf(table, token);
    const base = {
      combatantId,
      included: true,
      hitPointsBefore: before,
      hitPointsAfter: before,
      overridden: false,
    };
    if (input.source.kind === 'manual') {
      return {
        ...base,
        check: null,
        outcomes: effectOutcomes(state, actionId, input.effects ?? []),
      };
    }
    if (input.source.kind !== 'monsterAction' || actor?.kind !== 'creature') {
      return badSource(instance, 'The mock only resolves creature attacks and manual effects.');
    }
    const monster = MOCK_MONSTERS.find(({ id }) => id === actor.monster.id);
    const action = monster?.actions.find(({ key }) => key === input.source.actionKey);
    if (action === undefined || action.resolution.type !== 'attack') {
      return badSource(instance, 'The chosen action is not an attack of this creature.');
    }
    const attack = createMockRollResult(`1d20+${action.resolution.bonus}`, {
      advantage: input.advantage,
      visibility: 'hidden',
      campaignId: table.campaignId,
      sessionId: openSession(table)?.id ?? null,
      context: { type: 'attack', ref: null },
    });
    const natural = naturalDie(attack);
    const armorClass = armorClassOf(table, token);
    const critical = natural === 20;
    const hit = critical || (natural !== 1 && attack.total >= armorClass);
    const check: TargetCheck = { roll: attack, armorClass, hit, critical };
    const outcomes: ResolutionOutcome[] = hit
      ? action.resolution.onHit.flatMap((effect): ResolutionOutcome[] => {
          if (effect.type === 'condition') {
            return effectOutcomes(state, actionId, [
              {
                effect,
                remainingRounds:
                  effect.duration.type === 'rounds' ? (effect.duration.amount ?? null) : null,
                hiddenFromPlayers: false,
              },
            ]);
          }
          if (effect.type !== 'damage') {
            return [];
          }
          const dice = critical
            ? effect.dice.replace(
                /(\d+)d(\d+)/g,
                (_, count: string, sides: string) => `${Number(count) * 2}d${sides}`,
              )
            : effect.dice;
          const damage = createMockRollResult(dice, {
            visibility: 'hidden',
            context: { type: 'damage', ref: null },
          });
          return [
            {
              type: 'damage',
              rolled: damage.total,
              damageType: effect.damageType,
              adjustment: 'none',
              final: damage.total,
            },
          ];
        })
      : [];
    return withHitPoints({ ...base, check, outcomes });
  });
}

function sourceName(table: MockCampaignTable, input: ProposeActionInput): string {
  if (input.source.kind === 'manual') {
    return 'Effet ajouté par le MJ';
  }
  const actor =
    input.actorCombatantId === undefined || input.actorCombatantId === null
      ? null
      : combatantToken(table, input.actorCombatantId);
  if (actor?.kind !== 'creature') {
    return 'Action';
  }
  const monster = MOCK_MONSTERS.find(({ id }) => id === actor.monster.id);
  return monster?.actions.find(({ key }) => key === input.source.actionKey)?.name ?? 'Action';
}

function pendingAction(
  state: MockTableState,
  combatId: string,
  actionId: string,
  instance: string,
): { table: MockCampaignTable; action: ActionResolutionGm } {
  const { table } = findCombat(state, combatId, instance);
  const action = table.actions.get(actionId);
  if (action === undefined) {
    throw mockApiError(404, 'The requested action was not found.', instance);
  }
  if (action.status !== 'pending') {
    throw mockApiError(409, 'The action is not pending anymore.', instance, [
      { field: 'action', code: 'action_not_pending' },
    ]);
  }
  return { table, action };
}

interface CombatSubject {
  hitPoints: HitPoints;
  effects: ActiveEffect[];
}

function subjectOf(table: MockCampaignTable, token: TokenGm): CombatSubject | null {
  return token.kind === 'creature' ? token : (table.characters.get(token.characterId) ?? null);
}

function syncSubject(state: MockTableState, token: TokenGm, subject: CombatSubject): void {
  if (token.kind === 'character') {
    state.syncCharacter?.(token.characterId, {
      hitPoints: subject.hitPoints,
      effects: subject.effects,
    });
  }
}

function applyTarget(
  state: MockTableState,
  table: MockCampaignTable,
  target: ResolutionTarget,
): void {
  const token = combatantToken(table, target.combatantId);
  const subject = token === null ? null : subjectOf(table, token);
  if (token === null || subject === null || !target.included) {
    return;
  }
  const effects = target.outcomes.flatMap((outcome) =>
    outcome.type === 'effect' ? [outcome.effect] : [],
  );
  subject.hitPoints = { ...subject.hitPoints, ...target.hitPointsAfter };
  subject.effects.push(...effects);
  syncSubject(state, token, subject);
}

function mapTable(state: MockTableState, mapId: string, instance: string) {
  for (const table of state.tables.values()) {
    if (table.map?.id === mapId) {
      requireGm(table, instance);
      return { table, map: table.map };
    }
  }
  throw mockApiError(404, 'The requested map was not found.', instance);
}

function mockInitiative(index: number): number {
  return 20 - ((index * 7) % 17);
}

function undoTarget(
  state: MockTableState,
  table: MockCampaignTable,
  target: ResolutionTarget,
): void {
  const token = combatantToken(table, target.combatantId);
  const subject = token === null ? null : subjectOf(table, token);
  if (token === null || subject === null || !target.included) {
    return;
  }
  const added = new Set(
    target.outcomes.flatMap((outcome) => (outcome.type === 'effect' ? [outcome.effect.id] : [])),
  );
  subject.hitPoints = { ...subject.hitPoints, ...target.hitPointsBefore };
  subject.effects = subject.effects.filter(({ id }) => !added.has(id));
  syncSubject(state, token, subject);
}

function hasPendingAction(table: MockCampaignTable, combatId: Id): boolean {
  return [...table.actions.values()].some(
    (action) => action.combatId === combatId && action.status === 'pending',
  );
}

function turnEffectActions(
  state: MockTableState,
  table: MockCampaignTable,
  combatant: CombatantGm,
  timing: 'startOfTurn' | 'endOfTurn',
): ActionResolutionGm[] {
  const token = combatantToken(table, combatant.id);
  const subject = token === null ? null : subjectOf(table, token);
  if (table.combat === null || token === null || subject === null) {
    return [];
  }
  const combatId = table.combat.id;
  return subject.effects.flatMap((active): ActionResolutionGm[] => {
    const { effect } = active;
    if (effect.type !== 'free' || effect.trigger !== timing || !effect.dice) {
      return [];
    }
    const damage = createMockRollResult(effect.dice, {
      visibility: 'hidden',
      context: { type: 'damage', ref: null },
    });
    const before = hitPointsOf(table, token);
    const action: ActionResolutionGm = {
      view: 'gm',
      id: nextTableId(state),
      combatId,
      status: 'pending',
      proposedBy: MOCK_TABLE_USER,
      actor: null,
      source: { kind: 'turnEffect', ref: null, name: effect.name },
      cost: [],
      area: null,
      sharedRolls: [],
      targets: [
        withHitPoints({
          combatantId: combatant.id,
          included: true,
          hitPointsBefore: before,
          hitPointsAfter: before,
          overridden: false,
          check: null,
          outcomes: [
            {
              type: 'damage',
              rolled: damage.total,
              damageType: effect.damageType ?? 'force',
              adjustment: 'none',
              final: damage.total,
            },
          ],
        }),
      ],
      followUps: [],
      createdAt: now(),
      appliedAt: null,
      undoneAt: null,
    };
    table.actions.set(action.id, action);
    return [action];
  });
}

function countDownEffects(
  state: MockTableState,
  table: MockCampaignTable,
  combatant: CombatantGm,
): void {
  const token = combatantToken(table, combatant.id);
  const subject = token === null ? null : subjectOf(table, token);
  if (token === null || subject === null) {
    return;
  }
  subject.effects = subject.effects.flatMap((active): ActiveEffect[] => {
    if (active.remainingRounds === null) {
      return [active];
    }
    const remainingRounds = active.remainingRounds - 1;
    return remainingRounds <= 0 ? [] : [{ ...active, remainingRounds }];
  });
  syncSubject(state, token, subject);
}

function touchedTargets(action: ActionResolutionGm): Set<string> {
  return new Set(
    action.targets.filter(({ included }) => included).map(({ combatantId }) => combatantId),
  );
}

export function createMockCombatRepository(state = createMockTableState()): CombatRepository {
  return {
    async getCombat(combatId) {
      return clone(findCombat(state, combatId, `/combats/${combatId}`).combat);
    },

    async startCombat(mapId, input) {
      const instance = `/maps/${mapId}/combats`;
      const { table, map } = mapTable(state, mapId, instance);
      if (table.combat?.status === 'active') {
        throw mockApiError(409, 'A combat is already active in this campaign.', instance, [
          { field: 'combat', code: 'combat_already_active' },
        ]);
      }
      const onTokenLayer = map.tokens.filter(({ layer }) => layer === 'tokens');
      const chosen =
        input.tokenIds === undefined
          ? onTokenLayer
          : input.tokenIds.map((tokenId) => {
              const token = onTokenLayer.find(({ id }) => id === tokenId);
              if (token === undefined) {
                throw mockApiError(400, 'A token cannot join the combat.', instance, [
                  { field: 'tokenIds', code: 'invalid_value' },
                ]);
              }
              return token;
            });
      if (chosen.length === 0) {
        throw mockApiError(400, 'The combat needs at least one combatant.', instance, [
          { field: 'tokenIds', code: 'required' },
        ]);
      }
      const combatants: CombatantGm[] = chosen
        .map((token, index) => {
          const hidden = token.kind === 'creature' && token.hidden;
          return {
            id: nextTableId(state),
            tokenId: token.id,
            kind: token.kind,
            initiative: mockInitiative(index),
            initiativeRollId: null,
            hidden,
            seenByParty: !hidden,
            concentration: null,
            removed: false,
          };
        })
        .sort((first, second) => second.initiative - first.initiative);
      const sessionId = openSession(table)?.id ?? null;
      const combat = {
        id: nextTableId(state),
        campaignId: table.campaignId,
        mapId,
        sessionId,
        status: 'active' as const,
        round: 1,
        currentTurn: combatants[0]?.id ?? null,
        combatants,
      };
      table.combat = combat;
      const createdAt = now();
      table.journal.unshift({
        type: 'combatStart',
        id: nextTableId(state),
        sessionId,
        createdAt,
        combatId: combat.id,
        mapId,
      });
      if (combat.currentTurn !== null) {
        table.journal.unshift({
          type: 'turnStart',
          id: nextTableId(state),
          sessionId,
          createdAt,
          combatId: combat.id,
          round: 1,
          combatantId: combat.currentTurn,
        });
      }
      return clone(combat);
    },

    async endCombat(combatId) {
      const instance = `/combats/${combatId}/end`;
      const { table, combat } = findCombat(state, combatId, instance);
      if (combat.status !== 'active') {
        throw mockApiError(409, 'The combat is over.', instance, [
          { field: 'combat', code: 'combat_ended' },
        ]);
      }
      if (hasPendingAction(table, combatId)) {
        throw mockApiError(409, 'Some actions are still pending.', instance, [
          { field: 'combat', code: 'pending_actions' },
        ]);
      }
      combat.status = 'ended';
      combat.currentTurn = null;
      table.journal.unshift({
        type: 'combatEnd',
        id: nextTableId(state),
        sessionId: openSession(table)?.id ?? null,
        createdAt: now(),
        combatId,
      });
      return clone(combat);
    },

    async nextTurn(combatId) {
      const instance = `/combats/${combatId}/next-turn`;
      const { table, combat } = findCombat(state, combatId, instance);
      if (combat.status !== 'active') {
        throw mockApiError(409, 'The combat is over.', instance, [
          { field: 'combat', code: 'combat_ended' },
        ]);
      }
      if (hasPendingAction(table, combatId)) {
        throw mockApiError(409, 'Some actions are still pending.', instance, [
          { field: 'combat', code: 'pending_actions' },
        ]);
      }
      const order = combat.combatants.filter(({ removed }) => !removed);
      const index = order.findIndex(({ id }) => id === combat.currentTurn);
      const next = order[(index + 1) % order.length];
      if (next === undefined) {
        throw mockApiError(409, 'The combat has no combatant.', instance);
      }
      const ending = order[index];
      const pendingActions =
        ending === undefined ? [] : turnEffectActions(state, table, ending, 'endOfTurn');
      if (ending !== undefined) {
        countDownEffects(state, table, ending);
      }
      if (index + 1 >= order.length) {
        combat.round += 1;
      }
      combat.currentTurn = next.id;
      table.journal.unshift({
        type: 'turnStart',
        id: nextTableId(state),
        sessionId: openSession(table)?.id ?? null,
        createdAt: now(),
        combatId,
        round: combat.round,
        combatantId: next.id,
      });
      pendingActions.push(...turnEffectActions(state, table, next, 'startOfTurn'));
      return { combat: clone(combat), pendingActions: clone(pendingActions) };
    },

    async proposeAction(combatId, input) {
      const instance = `/combats/${combatId}/actions`;
      const { table } = findCombat(state, combatId, instance);
      const id = nextTableId(state);
      const targets = resolveTargets(state, table, id, input, instance);
      const action: ActionResolutionGm = {
        view: 'gm',
        id,
        combatId,
        status: 'pending',
        proposedBy: MOCK_TABLE_USER,
        actor: input.actorCombatantId ?? null,
        source: {
          kind: input.source.kind,
          ref:
            input.source.ref === undefined
              ? null
              : { id: input.source.ref, name: input.source.ref },
          name: sourceName(table, input),
        },
        cost: [],
        area: input.area ?? null,
        sharedRolls: [],
        targets,
        followUps: [],
        createdAt: now(),
        appliedAt: null,
        undoneAt: null,
      };
      table.actions.set(id, action);
      return clone(action);
    },

    async updatePendingAction(combatId, actionId, input) {
      const instance = `/combats/${combatId}/actions/${actionId}`;
      const { action } = pendingAction(state, combatId, actionId, instance);
      for (const override of input.targets ?? []) {
        const index = action.targets.findIndex(
          ({ combatantId }) => combatantId === override.combatantId,
        );
        const target = action.targets[index];
        if (target === undefined) {
          throw mockApiError(404, 'The requested target was not found.', instance);
        }
        let outcomes = target.outcomes;
        if (override.damage !== undefined) {
          const others = outcomes.filter(({ type }) => type !== 'damage');
          const first = outcomes.find(
            (outcome): outcome is DamageOutcome => outcome.type === 'damage',
          );
          outcomes = [
            {
              type: 'damage',
              rolled: first?.rolled ?? 0,
              damageType: first?.damageType ?? 'force',
              adjustment: first?.adjustment ?? 'none',
              final: Math.max(0, override.damage),
            },
            ...others,
          ];
        }
        action.targets[index] = withHitPoints({
          ...target,
          included: override.included ?? target.included,
          outcomes,
          overridden: true,
        });
      }
      if (input.addEffects !== undefined && input.addEffects.length > 0) {
        action.targets = action.targets.map((target) => ({
          ...target,
          outcomes: [
            ...target.outcomes,
            ...effectOutcomes(state, action.id, input.addEffects ?? []),
          ],
          overridden: true,
        }));
      }
      return clone(action);
    },

    async applyAction(combatId, actionId) {
      const instance = `/combats/${combatId}/actions/${actionId}/apply`;
      const { table, action } = pendingAction(state, combatId, actionId, instance);
      for (const target of action.targets) {
        applyTarget(state, table, target);
      }
      action.status = 'applied';
      action.appliedAt = now();
      table.journal.unshift({
        type: 'action',
        id: nextTableId(state),
        sessionId: openSession(table)?.id ?? null,
        createdAt: action.appliedAt,
        resolution: clone(action),
      });
      return clone(action);
    },

    async cancelAction(combatId, actionId) {
      const instance = `/combats/${combatId}/actions/${actionId}/cancel`;
      const { table, action } = pendingAction(state, combatId, actionId, instance);
      action.status = 'cancelled';
      table.journal.unshift({
        type: 'actionCancelled',
        id: nextTableId(state),
        sessionId: openSession(table)?.id ?? null,
        createdAt: now(),
        resolution: clone(action),
      });
      return clone(action);
    },

    async undoAction(combatId, actionId) {
      const instance = `/combats/${combatId}/actions/${actionId}/undo`;
      const { table } = findCombat(state, combatId, instance);
      const action = table.actions.get(actionId);
      if (action === undefined) {
        throw mockApiError(404, 'The requested action was not found.', instance);
      }
      if (action.status !== 'applied') {
        throw mockApiError(409, 'The action is not applied.', instance, [
          { field: 'action', code: 'action_not_applied' },
        ]);
      }
      const touched = touchedTargets(action);
      const later: ActionResolutionGm[] = [];
      for (const entry of table.journal) {
        if (entry.type === 'action' && entry.resolution.id === actionId) {
          break;
        }
        const newer = entry.type === 'action' ? table.actions.get(entry.resolution.id) : undefined;
        if (newer?.status === 'applied') {
          later.push(newer);
        }
      }
      if (later.some((newer) => [...touchedTargets(newer)].some((id) => touched.has(id)))) {
        throw mockApiError(
          409,
          'Undo the more recent actions on the same targets first.',
          instance,
          [{ field: 'action', code: 'undo_order' }],
        );
      }
      for (const target of action.targets) {
        undoTarget(state, table, target);
      }
      action.status = 'undone';
      action.undoneAt = now();
      table.journal.unshift({
        type: 'actionUndone',
        id: nextTableId(state),
        sessionId: openSession(table)?.id ?? null,
        createdAt: action.undoneAt,
        resolution: clone(action),
      });
      return clone(action);
    },
  };
}

type RecordKey = 'notes' | 'npcs' | 'locations' | 'quests';
type RecordOf<K extends RecordKey> = MockCampaignTable[K][number];

function createRecordRepository<K extends RecordKey, CreateInput, UpdateInput>(
  state: MockTableState,
  key: K,
  paths: { collection: string; item: string },
  build: (id: Id, input: CreateInput, updatedAt: string) => RecordOf<K>,
  label: (input: CreateInput | UpdateInput) => { field: string; value: string | undefined },
): CampaignRecordRepository<RecordOf<K>, CreateInput, UpdateInput> {
  const records = (table: MockCampaignTable) => table[key] as RecordOf<K>[];
  const find = (id: string) => {
    const instance = `${paths.item}/${id}`;
    for (const table of state.tables.values()) {
      const record = records(table).find((candidate) => candidate.id === id);
      if (record !== undefined) {
        requireGm(table, instance);
        return { table, record, instance };
      }
    }
    throw mockApiError(404, 'The requested record was not found.', instance);
  };
  return {
    async list(campaignId, params) {
      const instance = `/campaigns/${campaignId}/${paths.collection}`;
      const table = getTable(state, campaignId, instance);
      requireGm(table, instance);
      return paginate(records(table), params, instance);
    },

    async create(campaignId, input) {
      const instance = `/campaigns/${campaignId}/${paths.collection}`;
      const table = getTable(state, campaignId, instance);
      requireGm(table, instance);
      const { field, value } = label(input);
      required(field, value ?? '', instance);
      const record = build(nextTableId(state), input, now());
      records(table).unshift(record);
      return clone(record);
    },

    async update(id, input) {
      const { record, instance } = find(id);
      const { field, value } = label(input);
      required(field, value, instance);
      Object.assign(record, input, { updatedAt: now() });
      return clone(record);
    },

    async remove(id) {
      const { table } = find(id);
      const remaining = records(table).filter((candidate) => candidate.id !== id);
      Object.assign(table, { [key]: remaining });
    },
  };
}

export interface MockPreparationRepositories {
  notes: GmNoteRepository;
  npcs: NpcRepository;
  locations: LocationRepository;
  quests: QuestRepository;
}

export function createMockPreparationRepositories(
  state = createMockTableState(),
): MockPreparationRepositories {
  return {
    notes: createRecordRepository(
      state,
      'notes',
      { collection: 'notes', item: '/notes' },
      (id, input, updatedAt) => ({ id, ...input, title: input.title.trim(), updatedAt }),
      (input) => ({ field: 'title', value: input.title }),
    ),
    npcs: createRecordRepository(
      state,
      'npcs',
      { collection: 'npcs', item: '/npcs' },
      (id, input, updatedAt) => {
        const monster = MOCK_MONSTERS.find(({ id: monsterId }) => monsterId === input.statBlockId);
        return {
          id,
          name: input.name.trim(),
          description: input.description,
          statBlock: monster === undefined ? null : { id: monster.id, name: monster.name },
          locationId: input.locationId ?? null,
          updatedAt,
        };
      },
      (input) => ({ field: 'name', value: input.name }),
    ),
    locations: createRecordRepository(
      state,
      'locations',
      { collection: 'locations', item: '/locations' },
      (id, input, updatedAt) => ({
        id,
        name: input.name.trim(),
        description: input.description,
        mapId: input.mapId ?? null,
        areaId: input.areaId ?? null,
        updatedAt,
      }),
      (input) => ({ field: 'name', value: input.name }),
    ),
    quests: createRecordRepository(
      state,
      'quests',
      { collection: 'quests', item: '/quests' },
      (id, input, updatedAt) => ({ id, ...input, title: input.title.trim(), updatedAt }),
      (input) => ({ field: 'title', value: input.title }),
    ),
  };
}
