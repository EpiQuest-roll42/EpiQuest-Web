import { unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import { PLAYER_DISPLAY_ROLL_LIMIT, type PlayerRollRepository } from './PlayerRollRepository';

export function createHttpPlayerRollRepository(client: ApiClient): PlayerRollRepository {
  return {
    async listLatestPublicRolls(campaignId, displayToken) {
      const page = unwrap(
        await client.GET('/campaigns/{campaignId}/rolls', {
          params: {
            path: { campaignId },
            query: { limit: PLAYER_DISPLAY_ROLL_LIMIT },
          },
          headers: { 'X-Display-Token': displayToken },
          credentials: 'omit',
        }),
      );
      if (page.items.some((roll) => roll.visibility !== 'public')) {
        throw new Error("L'API a renvoyé un jet non public à la vue joueurs.");
      }
      return page.items;
    },
  };
}
