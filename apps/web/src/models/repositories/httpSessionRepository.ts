import type { CurrentUser, LoginInput } from '../api/schema';
import { ApiError } from './ApiError';
import type { ApiClient } from './apiClient';
import type { SessionRepository } from './SessionRepository';

export function createHttpSessionRepository(client: ApiClient): SessionRepository {
  return {
    async login(input: LoginInput): Promise<CurrentUser> {
      const result = await client.POST('/auth/login', { body: input });
      const status = result.response.status;

      if (result.error !== undefined) {
        throw new ApiError(result.error);
      }
      if (result.data === undefined) {
        throw new Error(`L'API n'a renvoyé aucune donnée (HTTP ${status}).`);
      }
      return result.data;
    },

    async getCurrentUser(): Promise<CurrentUser | null> {
      const result = await client.GET('/users/me');
      const status = result.response.status;

      if (status === 401) {
        return null;
      }
      if (result.error !== undefined) {
        throw new ApiError(result.error);
      }
      if (result.data === undefined) {
        throw new Error(`L'API n'a renvoyé aucune donnée (HTTP ${status}).`);
      }
      return result.data;
    },
  };
}
