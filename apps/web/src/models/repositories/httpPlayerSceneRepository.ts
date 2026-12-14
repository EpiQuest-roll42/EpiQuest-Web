import type { SceneView } from '../api/schema';
import { unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import type { PlayerSceneRepository } from './PlayerSceneRepository';

export function createHttpPlayerSceneRepository(client: ApiClient): PlayerSceneRepository {
  return {
    async getScene(campaignId, displayToken) {
      const scene: SceneView = unwrap(
        await client.GET('/campaigns/{campaignId}/scene', {
          params: { path: { campaignId } },
          headers: { 'X-Display-Token': displayToken },
          credentials: 'omit',
        }),
      );
      if (scene.view !== 'party') {
        throw new Error("L'API n'a pas renvoyé la scène joueurs.");
      }
      return scene;
    },
  };
}
