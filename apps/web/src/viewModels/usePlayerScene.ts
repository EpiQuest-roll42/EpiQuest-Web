import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import type { ScenePartyView } from '../models/api/schema';

const LOAD_ERROR_MESSAGE = 'Impossible de charger l’ordre des tours. Veuillez réessayer.';

export interface PlayerTurn {
  tokenId: string;
  name: string;
  isCurrentTurn: boolean;
}

export interface PlayerSceneViewState {
  round: number | null;
  turns: PlayerTurn[];
  currentTurnLabel: string | null;
}

export interface PlayerSceneScreenState {
  scene: PlayerSceneViewState | null;
  hasCampaignId: boolean;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

export function usePlayerScene(displayToken: string): PlayerSceneScreenState {
  const { campaignId } = useParams();
  const { playerScenes } = useRepositories();
  const enabled = campaignId !== undefined && displayToken !== '';
  const query = useQuery({
    queryKey: ['player-display-scene', campaignId],
    queryFn: () => {
      if (campaignId === undefined || displayToken === '') {
        throw new Error('La campagne et le jeton d’affichage sont requis.');
      }
      return playerScenes.getScene(campaignId, displayToken);
    },
    enabled,
    staleTime: 0,
  });

  const scene = query.data === undefined ? null : toPlayerSceneView(query.data);

  return {
    scene,
    hasCampaignId: campaignId !== undefined,
    isLoading: enabled && query.isFetching,
    error: query.isError ? LOAD_ERROR_MESSAGE : null,
    retry: () => {
      void query.refetch();
    },
  };
}

function toPlayerSceneView(scene: ScenePartyView): PlayerSceneViewState {
  return {
    round: scene.round,
    turns: scene.initiative.map((entry) => ({
      tokenId: entry.tokenId,
      name: entry.kind === 'character' ? entry.name : entry.displayName,
      isCurrentTurn: entry.tokenId === scene.currentTurn,
    })),
    currentTurnLabel: getCurrentTurnLabel(scene),
  };
}

function getCurrentTurnLabel(scene: ScenePartyView): string | null {
  if (scene.round === null) {
    return null;
  }
  if (scene.currentTurn === null) {
    return 'Tour du MJ';
  }

  const activeTurn = scene.initiative.find((entry) => entry.tokenId === scene.currentTurn);
  if (activeTurn === undefined) {
    return 'Tour en cours';
  }

  const name = activeTurn.kind === 'character' ? activeTurn.name : activeTurn.displayName;
  return `Au tour de ${name}`;
}
