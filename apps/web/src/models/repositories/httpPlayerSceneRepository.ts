import type { Problem, SceneView } from '../api/schema';
import { ApiError } from './ApiError';
import type { ApiClient } from './apiClient';
import type { PlayerSceneRepository } from './PlayerSceneRepository';

export function createHttpPlayerSceneRepository(client: ApiClient): PlayerSceneRepository {
  function unwrap<T>(result: { data?: T; error?: Problem; response: Response }): T {
    if (result.error !== undefined) {
      throw new ApiError(result.error);
    }
    if (result.data === undefined) {
      throw new Error(`L'API n'a renvoyé aucune donnée (HTTP ${result.response.status}).`);
    }
    return result.data;
  }

  return {
    async getScene(campaignId, displayToken) {
      const result = await client.GET('/campaigns/{campaignId}/scene', {
        params: { path: { campaignId } },
        headers: { 'X-Display-Token': displayToken },
        credentials: 'omit',
      });
      const scene: SceneView = unwrap(result);
      if (scene.view !== 'party') {
        throw new Error("L'API n'a pas renvoyé la scène joueurs.");
      }
      return scene;
    },
  };
}
