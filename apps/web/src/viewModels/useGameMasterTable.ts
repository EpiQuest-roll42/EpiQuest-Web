import { useEffect, useState } from 'react';
import {
  skipToken,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { useDiceAnimation } from '../app/diceAnimationHooks';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import type {
  ActionResolutionGm,
  ActiveEffect,
  AppliedEffect,
  CombatGm,
  DocumentGm,
  JournalEntryGm,
  MapGmView,
  Monster,
  ProposeActionInput,
  UpdatePendingActionInput,
} from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { campaignPreparationPath, campaignSessionPath } from './campaignPaths';
import { resolutionRolls } from './diceThrow';
import { DAMAGE_TYPE_IDS, damageTypeName } from './srdLabels';
import {
  effectLabel,
  gmActionSentence,
  gmJournalLines,
  groupJournal,
  type JournalGroup,
} from './journal';
import { toGmMapView, type PlayerMapViewState } from './sceneMap';
import { GM_JOURNAL_LIMIT, TABLE_REFRESH_MS, tableKeys } from './tableQueries';
import { useCombatLifecycle, type CombatLifecycleState } from './useCombatLifecycle';
import { useGmTokenControls, type GmTokenControls } from './useGmTokenControls';
import { useMapCharacters } from './useMapCharacters';
import { useTableDice, type TableDiceState } from './useTableDice';

export const TABLE_LOAD_ERROR_MESSAGE = 'Impossible de charger la vue MJ. Réessayez.';
export const TABLE_NOT_FOUND_MESSAGE = "Cette campagne n'existe pas ou vous n'en êtes pas membre.";
export const TABLE_ACTION_ERROR_MESSAGE = "L'action n'a pas abouti. Réessayez.";
export const EFFECT_NAME_REQUIRED = 'Donnez un nom à l’effet.';
export const EFFECT_NAME_MAX = 60;
export const EFFECT_DESCRIPTION_MAX = 500;
export const EFFECT_NAME_TOO_LONG = `Le nom fait ${EFFECT_NAME_MAX} caractères au plus.`;
export const EFFECT_DESCRIPTION_TOO_LONG = `La description fait ${EFFECT_DESCRIPTION_MAX} caractères au plus.`;
export const EFFECT_TARGETS_REQUIRED = 'Choisissez au moins une cible.';
export const EFFECT_CONDITION_REQUIRED = 'Choisissez un état.';
export const EFFECT_DICE_REQUIRED = 'Saisissez les dés des dégâts, par exemple 1d4.';
export const EFFECT_DICE_INVALID =
  'Ces dés ne sont pas valides : écrivez par exemple 1d4 ou 2d6+1.';
export const EFFECT_ROUNDS_INVALID =
  'Saisissez un nombre de rounds entre 1 et 100, ou laissez vide.';
export const DAMAGE_INVALID = 'Saisissez des dégâts entre 0 et 999.';
export const NEXT_TURN_BLOCKED =
  'Validez ou annulez les actions en attente avant de passer au tour suivant.';

export interface GmEffectView {
  id: string;
  name: string;
  label: string;
  endsThisTurn: boolean;
}

export interface GmCombatant {
  combatantId: string;
  tokenId: string;
  kind: 'character' | 'creature';
  name: string;
  initiative: number;
  armorClass: string;
  hitPoints: string;
  hitPointsLabel: string;
  isCurrent: boolean;
  hidden: boolean;
  monsterId: string | null;
  effects: GmEffectView[];
}

export interface PendingTargetView {
  combatantId: string;
  name: string;
  included: boolean;
  lines: string[];
  damage: number;
}

export interface PendingActionView {
  id: string;
  title: string;
  targets: PendingTargetView[];
}

export interface GmDocumentView {
  id: string;
  title: string;
  revealed: boolean;
  isShown: boolean;
  gmNotes: string;
}

export interface ActOption {
  value: string;
  label: string;
}

export type EffectTrigger = 'startOfTurn' | 'endOfTurn' | 'none';

export interface EffectDraft {
  targetIds: string[];
  kind: 'condition' | 'free';
  condition: string;
  name: string;
  description: string;
  trigger: EffectTrigger;
  dice: string;
  damageType: string;
  rounds: string;
  hiddenFromPlayers: boolean;
}

export type EffectField = 'targets' | 'condition' | 'name' | 'description' | 'dice' | 'rounds';

export interface EffectResult {
  field: EffectField | null;
  message: string;
}

export interface GameMasterTableState extends CombatLifecycleState {
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  campaignName: string;
  sessionLabel: string | null;
  hasOpenSession: boolean;
  startSession: () => void;
  endSession: () => void;
  isSessionPending: boolean;
  preparationPath: string;
  map: PlayerMapViewState | null;
  mapName: string | null;
  round: number | null;
  combatants: GmCombatant[];
  currentTurnLabel: string | null;
  hasCombat: boolean;
  nextTurn: () => void;
  isAdvancing: boolean;
  nextTurnBlocked: string | null;
  turnActor: ActOption | null;
  turnNote: string | null;
  actionOptions: (actorId: string) => ActOption[];
  targetOptions: ActOption[];
  proposeAttack: (actorId: string, actionKey: string, targetId: string) => void;
  isProposing: boolean;
  conditionOptions: ActOption[];
  damageTypeOptions: ActOption[];
  addEffect: (draft: EffectDraft) => Promise<EffectResult | null>;
  pending: PendingActionView[];
  applyAction: (actionId: string) => void;
  cancelAction: (actionId: string) => void;
  updateAction: (
    actionId: string,
    targets: { combatantId: string; included: boolean; damage: string }[],
  ) => Promise<string | null>;
  busyActionId: string | null;
  actionError: string | null;
  documents: GmDocumentView[];
  toggleReveal: (documentId: string) => void;
  showDocument: (documentId: string | null) => void;
  journal: JournalGroup[];
  dice: TableDiceState;
  tokens: GmTokenControls;
}

function isNotFound(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)
  );
}

export function activeCombatId(entries: readonly JournalEntryGm[]): string | null {
  const latest = entries.find(({ type }) => type === 'combatStart' || type === 'combatEnd');
  return latest?.type === 'combatStart' ? latest.combatId : null;
}

function rounds(count: number): string {
  return `${count} round${count > 1 ? 's' : ''}`;
}

function effectViews(
  effects: readonly ActiveEffect[],
  conditionNames: ReadonlyMap<string, string>,
): GmEffectView[] {
  return effects.map((active) => {
    const name = effectLabel(active.effect, conditionNames);
    return {
      id: active.id,
      name,
      label: active.remainingRounds === null ? name : `${name} · ${rounds(active.remainingRounds)}`,
      endsThisTurn: active.remainingRounds === 1,
    };
  });
}

function monsterIdsOf(map: MapGmView | null): string[] {
  return [
    ...new Set(
      (map?.tokens ?? []).flatMap((token) => (token.kind === 'creature' ? [token.monster.id] : [])),
    ),
  ];
}

export function useGameMasterTable(): GameMasterTableState {
  const { campaignId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const announce = useRouteAnnouncement();
  const animateDice = useDiceAnimation();
  const repositories = useRepositories();
  const { campaigns, scenes, campaignSessions, journal, documents, combats, srd } = repositories;
  const [pending, setPending] = useState<ActionResolutionGm[]>([]);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const campaignQuery = useQuery({
    queryKey: tableKeys.campaign(campaignId),
    queryFn: () => campaigns.get(campaignId),
  });
  const campaign = campaignQuery.data;
  const isGm = campaign?.viewerRole === 'gm';

  useEffect(() => {
    if (campaign?.viewerRole === 'player') {
      void navigate(campaignSessionPath(campaignId), { replace: true });
    }
  }, [campaign?.viewerRole, campaignId, navigate]);

  const live = { enabled: isGm, refetchInterval: TABLE_REFRESH_MS } as const;
  const sceneQuery = useQuery({
    queryKey: tableKeys.scene(campaignId),
    queryFn: () => scenes.getScene(campaignId),
    ...live,
  });
  const sessionsQuery = useQuery({
    queryKey: tableKeys.sessions(campaignId),
    queryFn: () => campaignSessions.listSessions(campaignId, { limit: 5 }),
    enabled: isGm,
  });
  const journalQuery = useQuery({
    queryKey: tableKeys.journal(campaignId),
    queryFn: () => journal.listJournal(campaignId, { limit: GM_JOURNAL_LIMIT }),
    ...live,
  });
  const documentsQuery = useQuery({
    queryKey: tableKeys.documents(campaignId),
    queryFn: () => documents.listDocuments(campaignId),
    enabled: isGm,
  });
  const journalEntries = journalQuery.data?.view === 'gm' ? journalQuery.data.items : [];
  const combatId = activeCombatId(journalEntries);
  const conditionsQuery = useQuery({
    queryKey: ['srd', 'conditions'],
    queryFn: () => srd.listConditions({ limit: 100 }),
    staleTime: Infinity,
  });
  const conditionNames = new Map(
    (conditionsQuery.data?.items ?? []).map(({ id, name }) => [id, name]),
  );
  const combatQuery = useQuery({
    queryKey: tableKeys.combat(campaignId, combatId ?? ''),
    queryFn: combatId === null ? skipToken : () => combats.getCombat(combatId),
  });
  const scene = sceneQuery.data?.view === 'gm' ? sceneQuery.data : null;
  const map = scene?.activeMap ?? null;
  const characterInfo = useMapCharacters(map);
  const monsterQueries = useQueries({
    queries: monsterIdsOf(map).map((monsterId) => ({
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

  const combat: CombatGm | null = combatQuery.data?.status === 'active' ? combatQuery.data : null;
  const combatants: GmCombatant[] = (combat?.combatants ?? [])
    .filter(({ removed }) => !removed)
    .flatMap((combatant): GmCombatant[] => {
      const token = map?.tokens.find(({ id }) => id === combatant.tokenId);
      if (token === undefined) {
        return [];
      }
      const base = {
        combatantId: combatant.id,
        tokenId: token.id,
        initiative: combatant.initiative,
        isCurrent: combat?.currentTurn === combatant.id,
        hidden: combatant.hidden,
      };
      if (token.kind === 'creature') {
        const { current, max, temporary } = token.hitPoints;
        const armorClass = monsters.get(token.monster.id)?.armorClass;
        return [
          {
            ...base,
            kind: 'creature',
            name: token.displayName,
            armorClass: armorClass === undefined ? '—' : String(armorClass),
            hitPoints: `${current} / ${max}`,
            hitPointsLabel: `${current} PV sur ${max}${temporary > 0 ? `, ${temporary} temporaires` : ''}`,
            monsterId: token.monster.id,
            effects: effectViews(token.effects, conditionNames),
          },
        ];
      }
      const info = characterInfo.get(token.characterId);
      return [
        {
          ...base,
          kind: 'character',
          name: info?.name ?? 'Personnage',
          armorClass:
            info?.armorClass === null || info === undefined ? '—' : String(info.armorClass),
          hitPoints: info === undefined ? '—' : `${info.hitPoints.current} / ${info.hitPoints.max}`,
          hitPointsLabel:
            info === undefined
              ? 'PV inconnus'
              : `${info.hitPoints.current} PV sur ${info.hitPoints.max}`,
          monsterId: null,
          effects: effectViews(info?.effects ?? [], conditionNames),
        },
      ];
    });

  const combatantName = (combatantId: string): string => {
    const known = combatants.find((entry) => entry.combatantId === combatantId);
    if (known !== undefined) {
      return known.name;
    }
    const tokenId = combat?.combatants.find(({ id }) => id === combatantId)?.tokenId;
    const token = map?.tokens.find(({ id }) => id === tokenId);
    if (token?.kind === 'creature') {
      return token.displayName;
    }
    return token === undefined
      ? 'Combattant'
      : (characterInfo.get(token.characterId)?.name ?? 'Personnage');
  };

  const refreshTable = () => {
    void queryClient.invalidateQueries({ queryKey: tableKeys.all(campaignId) });
    void queryClient.invalidateQueries({ queryKey: ['characters', 'sheet'] });
  };

  const lifecycle = useCombatLifecycle({
    campaignId,
    combatId,
    map,
    characterName: (characterId) => characterInfo.get(characterId)?.name ?? 'Personnage',
    combatantName,
    refreshTable,
    announce,
  });

  const sessionMutation = useMutation({
    mutationFn: (kind: 'start' | 'end') =>
      kind === 'start'
        ? campaignSessions.startSession(campaignId)
        : campaignSessions.endSession(campaignId),
    onSuccess: (session, kind) => {
      void queryClient.invalidateQueries({ queryKey: tableKeys.sessions(campaignId) });
      announce(
        kind === 'start' ? `Séance ${session.number} ouverte.` : `Séance ${session.number} close.`,
      );
    },
  });

  const nextTurnMutation = useMutation({
    mutationFn: ({ id }: { id: string; ending: GmCombatant | null }) => combats.nextTurn(id),
    onSuccess: (result, { ending }) => {
      queryClient.setQueryData(tableKeys.combat(campaignId, result.combat.id), result.combat);
      setPending((current) => [...current, ...result.pendingActions]);
      refreshTable();
      const next = result.combat.combatants.find(({ id }) => id === result.combat.currentTurn);
      const expired = (ending?.effects ?? [])
        .filter(({ endsThisTurn }) => endsThisTurn)
        .map(({ name }) => name);
      const triggered = result.pendingActions.map(
        (action) =>
          `${action.source.name} sur ${action.targets.map(({ combatantId }) => combatantName(combatantId)).join(', ')}`,
      );
      announce(
        [
          `Round ${result.combat.round} : au tour de ${next === undefined ? 'personne' : combatantName(next.id)}.`,
          ending === null || expired.length === 0
            ? null
            : `Fin pour ${ending.name} : ${expired.join(', ')}.`,
          triggered.length === 0 ? null : `À valider : ${triggered.join(' ; ')}.`,
        ]
          .filter((sentence): sentence is string => sentence !== null)
          .join(' '),
      );
    },
  });

  const proposeMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: ProposeActionInput }) =>
      combats.proposeAction(id, input),
    onSuccess: (action) => {
      if (action.view === 'gm') {
        animateDice(resolutionRolls(action));
        setPending((current) => [...current, action]);
        announce(`Action en attente de validation : ${gmActionSentence(action, combatantName)}.`);
      }
    },
  });

  const resolveMutation = useMutation({
    mutationFn: async ({
      kind,
      actionId,
      input,
    }: {
      kind: 'apply' | 'cancel' | 'update';
      actionId: string;
      input?: UpdatePendingActionInput;
    }) => {
      if (combatId === null) {
        throw new Error('Aucun combat en cours.');
      }
      setBusyActionId(actionId);
      if (kind === 'apply') {
        return combats.applyAction(combatId, actionId);
      }
      if (kind === 'cancel') {
        return combats.cancelAction(combatId, actionId);
      }
      return combats.updatePendingAction(combatId, actionId, input ?? {});
    },
    onSuccess: (action, { kind, actionId }) => {
      if (kind === 'update' && action.view === 'gm') {
        setPending((current) => current.map((entry) => (entry.id === actionId ? action : entry)));
        announce('Action modifiée.');
        return;
      }
      setPending((current) => current.filter(({ id }) => id !== actionId));
      refreshTable();
      announce(kind === 'apply' ? 'Action appliquée.' : 'Action annulée.');
    },
    onSettled: () => setBusyActionId(null),
  });

  const documentMutation = useMutation({
    mutationFn: async ({
      kind,
      documentId,
    }: {
      kind: 'reveal' | 'hide' | 'show';
      documentId: string | null;
    }) => {
      if (kind === 'show') {
        return documents.showDocumentOnDisplay(campaignId, { documentId });
      }
      if (documentId === null) {
        return null;
      }
      return kind === 'reveal'
        ? documents.revealDocument(documentId)
        : documents.hideDocument(documentId);
    },
    onSuccess: (_result, { kind, documentId }) => {
      void queryClient.invalidateQueries({ queryKey: tableKeys.documents(campaignId) });
      void queryClient.invalidateQueries({ queryKey: tableKeys.scene(campaignId) });
      const title = documentList.find(({ id }) => id === documentId)?.title ?? '';
      announce(
        kind === 'reveal'
          ? `Document révélé : ${title}.`
          : kind === 'hide'
            ? `Document caché : ${title}.`
            : documentId === null
              ? "Plus aucun document affiché sur l'écran de table."
              : `Document affiché sur l'écran de table : ${title}.`,
      );
    },
  });

  const dice = useTableDice(campaignId, { isGameMaster: true });
  const tokens = useGmTokenControls({
    campaignId,
    map,
    combatants,
    monsters,
    hasCombat: combat !== null,
    tokenName: (token) =>
      token.kind === 'creature'
        ? token.displayName
        : (characterInfo.get(token.characterId)?.name ?? 'Personnage'),
  });

  const documentList: DocumentGm[] =
    documentsQuery.data?.view === 'gm' ? documentsQuery.data.items : [];
  const openSession = sessionsQuery.data?.items.find(({ endedAt }) => endedAt === null) ?? null;
  const current = combatants.find(({ isCurrent }) => isCurrent);

  const attacksOf = (actorId: string) => {
    const actor = combatants.find(({ combatantId }) => combatantId === actorId);
    const monster =
      actor?.monsterId === null || actor === undefined
        ? undefined
        : monsters.get(actor.monsterId ?? '');
    return (monster?.actions ?? []).filter(({ resolution }) => resolution.type === 'attack');
  };
  const actionOptions = (actorId: string): ActOption[] =>
    attacksOf(actorId).map(({ key, name }) => ({ value: key, label: name }));
  const nextTurnBlocked = pending.length > 0 ? NEXT_TURN_BLOCKED : null;

  const error = campaignQuery.isError
    ? isNotFound(campaignQuery.error)
      ? TABLE_NOT_FOUND_MESSAGE
      : TABLE_LOAD_ERROR_MESSAGE
    : sceneQuery.isError
      ? TABLE_LOAD_ERROR_MESSAGE
      : null;

  const mutationError =
    proposeMutation.isError ||
    resolveMutation.isError ||
    nextTurnMutation.isError ||
    documentMutation.isError ||
    sessionMutation.isError
      ? TABLE_ACTION_ERROR_MESSAGE
      : null;

  return {
    ...lifecycle,
    isLoading:
      campaignQuery.isPending ||
      (isGm && sceneQuery.isPending) ||
      campaign?.viewerRole === 'player',
    error,
    retry: () => {
      void campaignQuery.refetch();
      void sceneQuery.refetch();
    },
    campaignName: campaign?.name ?? 'Campagne',
    sessionLabel: openSession === null ? null : `Séance ${openSession.number}`,
    hasOpenSession: openSession !== null,
    startSession: () => {
      if (!sessionMutation.isPending) {
        sessionMutation.mutate('start');
      }
    },
    endSession: () => {
      if (!sessionMutation.isPending) {
        sessionMutation.mutate('end');
      }
    },
    isSessionPending: sessionMutation.isPending,
    preparationPath: campaignPreparationPath(campaignId),
    map: map === null ? null : toGmMapView(map, characterInfo),
    mapName: map?.name ?? null,
    round: combat?.round ?? null,
    combatants,
    currentTurnLabel: current === undefined ? null : `Au tour de ${current.name}`,
    hasCombat: combat !== null,
    nextTurn: () => {
      if (nextTurnBlocked !== null) {
        announce(nextTurnBlocked);
        return;
      }
      if (combatId !== null && !nextTurnMutation.isPending) {
        nextTurnMutation.mutate({ id: combatId, ending: current ?? null });
      }
    },
    isAdvancing: nextTurnMutation.isPending,
    nextTurnBlocked,
    turnActor:
      current?.kind === 'creature' ? { value: current.combatantId, label: current.name } : null,
    turnNote:
      current?.kind === 'character'
        ? `C’est le tour de ${current.name} : son joueur choisit son action.`
        : null,
    actionOptions,
    targetOptions: combatants.map(({ combatantId, name }) => ({ value: combatantId, label: name })),
    proposeAttack: (actorId, actionKey, targetId) => {
      const actor = combatants.find(({ combatantId }) => combatantId === actorId);
      if (
        combatId === null ||
        actor?.monsterId === null ||
        actor === undefined ||
        proposeMutation.isPending
      ) {
        return;
      }
      proposeMutation.mutate({
        id: combatId,
        input: {
          actorCombatantId: actorId,
          source: { kind: 'monsterAction', ref: actor.monsterId ?? undefined, actionKey },
          targetCombatantIds: [targetId],
        },
      });
    },
    isProposing: proposeMutation.isPending,
    conditionOptions: (conditionsQuery.data?.items ?? []).map(({ id, name }) => ({
      value: id,
      label: name,
    })),
    damageTypeOptions: DAMAGE_TYPE_IDS.map((id) => ({ value: id, label: damageTypeName(id) })),
    addEffect: async (draft) => {
      const name = draft.name.trim();
      const description = draft.description.trim();
      const dice = draft.dice.trim();
      const rounds = draft.rounds.trim() === '' ? null : Number(draft.rounds);
      const check = (): EffectResult | null => {
        if (draft.targetIds.length === 0) {
          return { field: 'targets', message: EFFECT_TARGETS_REQUIRED };
        }
        if (draft.kind === 'condition' && draft.condition === '') {
          return { field: 'condition', message: EFFECT_CONDITION_REQUIRED };
        }
        if (draft.kind === 'free') {
          if (name === '') return { field: 'name', message: EFFECT_NAME_REQUIRED };
          if ([...name].length > EFFECT_NAME_MAX) {
            return { field: 'name', message: EFFECT_NAME_TOO_LONG };
          }
          if ([...description].length > EFFECT_DESCRIPTION_MAX) {
            return { field: 'description', message: EFFECT_DESCRIPTION_TOO_LONG };
          }
          if (draft.damageType !== '' && dice === '') {
            return { field: 'dice', message: EFFECT_DICE_REQUIRED };
          }
        }
        if (rounds !== null && (!Number.isInteger(rounds) || rounds < 1 || rounds > 100)) {
          return { field: 'rounds', message: EFFECT_ROUNDS_INVALID };
        }
        return null;
      };
      const invalid = check();
      if (invalid !== null) {
        return invalid;
      }
      if (combatId === null) {
        return { field: null, message: TABLE_ACTION_ERROR_MESSAGE };
      }
      const effect: AppliedEffect =
        draft.kind === 'condition'
          ? {
              type: 'condition',
              condition: draft.condition,
              duration:
                rounds === null
                  ? { type: 'untilDispelled', concentration: false }
                  : { type: 'rounds', amount: rounds, concentration: false },
            }
          : {
              type: 'free',
              name,
              ...(description === '' ? {} : { description }),
              trigger: draft.trigger,
              dice: dice === '' ? null : dice,
              damageType: draft.damageType === '' ? null : draft.damageType,
              durationRounds: rounds,
            };
      try {
        await proposeMutation.mutateAsync({
          id: combatId,
          input: {
            actorCombatantId: null,
            source: { kind: 'manual' },
            targetCombatantIds: draft.targetIds,
            effects: [
              { effect, remainingRounds: rounds, hiddenFromPlayers: draft.hiddenFromPlayers },
            ],
          },
        });
        return null;
      } catch (error) {
        const field = error instanceof ApiError ? (error.problem.errors?.[0]?.field ?? '') : '';
        return field.includes('dice')
          ? { field: 'dice', message: EFFECT_DICE_INVALID }
          : { field: null, message: TABLE_ACTION_ERROR_MESSAGE };
      }
    },

    pending: pending.map((action) => ({
      id: action.id,
      title:
        action.source.kind === 'turnEffect'
          ? `Effet de tour · ${action.source.name}`
          : `${action.actor === null ? 'MJ' : combatantName(action.actor)} · ${action.source.name}`,
      targets: action.targets.map((target) => {
        const damage = target.outcomes.reduce(
          (total, outcome) => total + (outcome.type === 'damage' ? outcome.final : 0),
          0,
        );
        const check = target.check as
          | (typeof target.check & {
              armorClass?: number;
              hit?: boolean;
              dc?: number;
              success?: boolean;
            })
          | null;
        const lines = [
          check === null
            ? null
            : check.armorClass !== undefined
              ? `Attaque ${check.roll.expression} = ${check.roll.total} contre CA ${check.armorClass} : ${check.hit === true ? 'touché' : 'raté'}`
              : `Sauvegarde ${check.roll.total} contre DD ${check.dc ?? '—'} : ${check.success === true ? 'réussie' : 'ratée'}`,
          ...target.outcomes.map((outcome) =>
            outcome.type === 'damage'
              ? `Dégâts ${outcome.final} (${damageTypeName(outcome.damageType)})`
              : outcome.type === 'healing'
                ? `Soins ${outcome.amount}`
                : `Effet : ${effectLabel(outcome.effect.effect, conditionNames)}${outcome.effect.remainingRounds === null ? '' : `, ${outcome.effect.remainingRounds} rounds`}${outcome.effect.hiddenFromPlayers ? ' (caché aux joueurs)' : ''}`,
          ),
          `PV ${target.hitPointsBefore.current} → ${target.hitPointsAfter.current}`,
          target.overridden ? 'Modifié par le MJ' : null,
        ].filter((value): value is string => value !== null);
        return {
          combatantId: target.combatantId,
          name: combatantName(target.combatantId),
          included: target.included,
          lines,
          damage,
        };
      }),
    })),
    applyAction: (actionId) => {
      if (!resolveMutation.isPending) {
        resolveMutation.mutate({ kind: 'apply', actionId });
      }
    },
    cancelAction: (actionId) => {
      if (!resolveMutation.isPending) {
        resolveMutation.mutate({ kind: 'cancel', actionId });
      }
    },
    updateAction: async (actionId, targets) => {
      const overrides: NonNullable<UpdatePendingActionInput['targets']> = [];
      for (const target of targets) {
        const damage = target.damage.trim() === '' ? undefined : Number(target.damage);
        if (damage !== undefined && (!Number.isInteger(damage) || damage < 0 || damage > 999)) {
          return DAMAGE_INVALID;
        }
        overrides.push({ combatantId: target.combatantId, included: target.included, damage });
      }
      try {
        await resolveMutation.mutateAsync({
          kind: 'update',
          actionId,
          input: { targets: overrides },
        });
        return null;
      } catch {
        return TABLE_ACTION_ERROR_MESSAGE;
      }
    },
    busyActionId,
    actionError: mutationError,
    documents: documentList.map((document) => ({
      id: document.id,
      title: document.title,
      revealed: document.revealed,
      isShown: scene?.document?.id === document.id,
      gmNotes: document.gmNotes,
    })),
    toggleReveal: (documentId) => {
      const document = documentList.find(({ id }) => id === documentId);
      if (document !== undefined && !documentMutation.isPending) {
        documentMutation.mutate({ kind: document.revealed ? 'hide' : 'reveal', documentId });
      }
    },
    showDocument: (documentId) => {
      if (!documentMutation.isPending) {
        documentMutation.mutate({ kind: 'show', documentId });
      }
    },
    journal: groupJournal(gmJournalLines(journalEntries, combatantName, combat?.id ?? null)),
    dice,
    tokens,
  };
}
