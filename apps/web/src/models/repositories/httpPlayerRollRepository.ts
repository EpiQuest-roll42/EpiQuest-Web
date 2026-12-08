import type { Problem, RollResultPage } from '../api/schema';
import { ApiError } from './ApiError';
import type { ApiClient } from './apiClient';
import { PLAYER_DISPLAY_ROLL_LIMIT, type PlayerRollRepository } from './PlayerRollRepository';

export function createHttpPlayerRollRepository(client: ApiClient): PlayerRollRepository {
  function unwrap(result: {
    data?: RollResultPage;
    error?: Problem;
    response: Response;
  }): RollResultPage {
    if (result.error !== undefined) {
      throw new ApiError(result.error);
    }
    if (result.data === undefined) {
      throw new Error(`L'API n'a renvoyé aucune donnée (HTTP ${result.response.status}).`);
    }
    if (result.data.items.some((roll) => roll.visibility !== 'public')) {
      throw new Error("L'API a renvoyé un jet non public à la vue joueurs.");
    }
    return result.data;
  }

  return {
    async listLatestPublicRolls(campaignId, displayToken) {
      const result = await client.GET('/campaigns/{campaignId}/rolls', {
        params: {
          path: { campaignId },
          query: { limit: PLAYER_DISPLAY_ROLL_LIMIT },
        },
        headers: { 'X-Display-Token': displayToken },
        credentials: 'omit',
      });
      return unwrap(result).items;
    },
  };
}
