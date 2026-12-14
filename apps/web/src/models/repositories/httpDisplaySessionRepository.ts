import { unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import type { DisplaySessionRepository } from './DisplaySessionRepository';

export function createHttpDisplaySessionRepository(client: ApiClient): DisplaySessionRepository {
  return {
    async create(campaignId) {
      return unwrap(
        await client.POST('/campaigns/{campaignId}/display-sessions', {
          params: { path: { campaignId } },
        }),
      );
    },
  };
}
