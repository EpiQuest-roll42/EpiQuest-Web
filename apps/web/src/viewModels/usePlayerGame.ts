import { useEffect } from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import type { CharacterView } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { campaignPath, characterSheetPath } from './campaignPaths';
import {
  toCharacterSheetScreen,
  type SheetAbility,
  type SheetEffect,
  type SheetHitPoints,
} from './characterSheet';
import { characterQueryKey } from './characterQueries';
import { groupJournal, partyJournalLines, type JournalGroup } from './journal';
import { toPlayerSceneView, type PlayerSceneViewState } from './sceneMap';
import { TABLE_REFRESH_MS, tableKeys } from './tableQueries';
import { useCharacterRest, type CharacterRestState } from './useCharacterRest';
import { useTableDice, type TableDiceState } from './useTableDice';

export const GAME_LOAD_ERROR_MESSAGE = 'Impossible de charger la partie. Réessayez.';
export const GAME_NOT_FOUND_MESSAGE = "Cette campagne n'existe pas ou vous n'en faites pas partie.";

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

export interface GameDocument {
  id: string;
  title: string;
  body: string | null;
  revealedAt: string;
  revealedLabel: string;
  isShown: boolean;
}

export const REST_DURING_COMBAT =
  'Un combat est en cours : les repos seront possibles quand le MJ y aura mis fin.';

export interface QuickSheet {
  name: string;
  summary: string;
  sheetPath: string;
  hitPoints: SheetHitPoints | null;
  hitPointsPercent: number;
  deathSaves: string | null;
  stats: { label: string; value: string }[];
  abilities: Pick<SheetAbility, 'code' | 'abbreviation' | 'label' | 'modifier'>[];
  hitDice: string | null;
  hitDiceRemaining: number;
  spellSlots: string[];
  effects: SheetEffect[];
}

export interface PlayerGameScreenState {
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  campaignName: string;
  sessionLabel: string | null;
  scene: PlayerSceneViewState | null;
  shownDocument: GameDocument | null;
  documents: GameDocument[];
  journal: JournalGroup[];
  character: QuickSheet | null;
  hasCharacter: boolean;
  rest: CharacterRestState;
  restBlocked: string | null;
  dice: TableDiceState;
}

function isNotFound(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)
  );
}

const QUICK_STATS = ['armor-class', 'initiative', 'passive-perception', 'speed'];

function quickSheet(sheet: CharacterView): QuickSheet | null {
  const screen = toCharacterSheetScreen(sheet);
  if (screen.viewer === 'party') {
    return null;
  }
  const hitPoints = screen.hitPoints;
  return {
    name: screen.name,
    summary: screen.summary,
    sheetPath: characterSheetPath(screen.id),
    hitPoints,
    hitPointsPercent:
      hitPoints === null || hitPoints.max === 0
        ? 0
        : Math.round((Math.min(hitPoints.current, hitPoints.max) / hitPoints.max) * 100),
    deathSaves: hitPoints?.current === 0 ? screen.deathSaves : null,
    stats: QUICK_STATS.flatMap((key) => {
      const stat = screen.combat.find((entry) => entry.key === key);
      return stat === undefined ? [] : [{ label: stat.label, value: stat.value }];
    }),
    abilities: screen.abilities.map(({ code, abbreviation, label, modifier }) => ({
      code,
      abbreviation,
      label,
      modifier,
    })),
    hitDice: screen.hitDice,
    hitDiceRemaining: screen.hitDiceRemaining,
    spellSlots: screen.spellcasting?.slots.map(({ label }) => label) ?? [],
    effects: screen.effects,
  };
}

export function usePlayerGame(): PlayerGameScreenState {
  const { campaignId = '' } = useParams();
  const navigate = useNavigate();
  const { campaigns, scenes, campaignSessions, journal, documents, characters } = useRepositories();

  const campaignQuery = useQuery({
    queryKey: tableKeys.campaign(campaignId),
    queryFn: () => campaigns.get(campaignId),
  });
  const campaign = campaignQuery.data;
  const isPlayer = campaign?.viewerRole === 'player';
  const myCharacter = campaign?.viewerRole === 'player' ? (campaign.myCharacter ?? null) : null;

  useEffect(() => {
    if (campaign?.viewerRole === 'gm') {
      void navigate(campaignPath(campaignId), { replace: true });
    }
  }, [campaign?.viewerRole, campaignId, navigate]);

  const live = { enabled: isPlayer, refetchInterval: TABLE_REFRESH_MS } as const;
  const sceneQuery = useQuery({
    queryKey: tableKeys.scene(campaignId),
    queryFn: () => scenes.getScene(campaignId),
    ...live,
  });
  const sessionsQuery = useQuery({
    queryKey: tableKeys.sessions(campaignId),
    queryFn: () => campaignSessions.listSessions(campaignId, { limit: 5 }),
    ...live,
  });
  const journalQuery = useQuery({
    queryKey: tableKeys.journal(campaignId),
    queryFn: () => journal.listJournal(campaignId, { session: 'current', limit: 30 }),
    ...live,
  });
  const documentsQuery = useQuery({
    queryKey: tableKeys.documents(campaignId),
    queryFn: () => documents.listDocuments(campaignId),
    ...live,
  });
  const characterQuery = useQuery({
    queryKey: characterQueryKey(myCharacter?.id ?? ''),
    queryFn: myCharacter === null ? skipToken : () => characters.get(myCharacter.id),
    refetchInterval: TABLE_REFRESH_MS,
  });
  const rest = useCharacterRest(characterQuery.data ?? null);

  const dice = useTableDice(campaignId, { isGameMaster: false, characterId: myCharacter?.id });

  const scene = sceneQuery.data?.view === 'party' ? sceneQuery.data : null;
  const openSession = sessionsQuery.data?.items.find(({ endedAt }) => endedAt === null) ?? null;
  const shownId = scene?.document?.id ?? null;
  const documentList =
    documentsQuery.data?.view === 'party'
      ? documentsQuery.data.items.map((document): GameDocument => ({
          id: document.id,
          title: document.title,
          body: document.body,
          revealedAt: document.revealedAt,
          revealedLabel: `Révélé le ${dateFormat.format(new Date(document.revealedAt))}`,
          isShown: document.id === shownId,
        }))
      : [];
  const sheet = characterQuery.data?.view === 'owner' ? characterQuery.data : null;

  const error = campaignQuery.isError
    ? isNotFound(campaignQuery.error)
      ? GAME_NOT_FOUND_MESSAGE
      : GAME_LOAD_ERROR_MESSAGE
    : sceneQuery.isError
      ? GAME_LOAD_ERROR_MESSAGE
      : null;

  return {
    isLoading:
      campaignQuery.isPending ||
      (isPlayer && sceneQuery.isPending) ||
      campaign?.viewerRole === 'gm',
    error,
    retry: () => {
      void campaignQuery.refetch();
      void sceneQuery.refetch();
    },
    campaignName: campaign?.name ?? 'Partie',
    sessionLabel: openSession === null ? null : `Séance ${openSession.number}`,
    scene: scene === null ? null : toPlayerSceneView(scene),
    shownDocument: documentList.find(({ isShown }) => isShown) ?? null,
    documents: documentList,
    journal: groupJournal(
      journalQuery.data?.view === 'party' ? partyJournalLines(journalQuery.data.items) : [],
    ),
    hasCharacter: myCharacter !== null,
    character: sheet === null ? null : quickSheet(sheet),
    rest,
    restBlocked: scene?.round === null || scene === null ? null : REST_DURING_COMBAT,
    dice,
  };
}
