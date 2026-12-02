import type { Problem } from '../api/schema';
import { ApiError } from './ApiError';
import type { ApiClient } from './apiClient';
import type { DisplaySessionRepository } from './DisplaySessionRepository';

export function createHttpDisplaySessionRepository(client: ApiClient): DisplaySessionRepository {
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
    async create(campaignId) {
      const result = await client.POST('/campaigns/{campaignId}/display-sessions', {
        params: { path: { campaignId } },
      });
      return unwrap(result);
    },
  };
}
