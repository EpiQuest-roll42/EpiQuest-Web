import type { CurrentUser } from '../api/schema';
import { unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import type { SessionRepository } from './SessionRepository';

export function createHttpSessionRepository(client: ApiClient): SessionRepository {
  return {
    async getCurrentUser(): Promise<CurrentUser | null> {
      const result = await client.GET('/users/me');
      if (result.response.status === 401) {
        return null;
      }
      return unwrap(result);
    },
  };
}
