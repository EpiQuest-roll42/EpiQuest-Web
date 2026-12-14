import { useRepositories } from '../app/repositoriesContext';
import { toPlayerSceneView, type PlayerSceneViewState } from './sceneMap';
import { usePlayerDisplayQuery, type PlayerDisplayQueryState } from './usePlayerDisplayQuery';

export type {
  PlayerMapCell,
  PlayerMapCreatureToken,
  PlayerMapDoor,
  PlayerMapSegment,
  PlayerMapToken,
  PlayerMapTokenViewState,
  PlayerMapViewState,
  PlayerSceneViewState,
  PlayerTurn,
} from './sceneMap';

const LOAD_ERROR_MESSAGE = "Impossible de charger l'écran de table. Veuillez réessayer.";

export interface PlayerSceneScreenState extends Omit<
  PlayerDisplayQueryState<PlayerSceneViewState>,
  'data'
> {
  scene: PlayerSceneViewState | null;
}

export function usePlayerScene(displayToken: string): PlayerSceneScreenState {
  const { playerScenes } = useRepositories();
  const { data, ...state } = usePlayerDisplayQuery(
    'player-display-scene',
    displayToken,
    async (campaignId, token) => toPlayerSceneView(await playerScenes.getScene(campaignId, token)),
    LOAD_ERROR_MESSAGE,
  );
  return { scene: data, ...state };
}
