import type { CurrentUser, Problem } from '../api/schema';
import { ApiError } from './ApiError';
import type { ApiClient } from './apiClient';
import type { UserRepository } from './UserRepository';

export function createHttpUserRepository(client: ApiClient): UserRepository {
  function throwOnError(result: { error?: Problem }): void {
    if (result.error !== undefined) {
      throw new ApiError(result.error);
    }
  }

  return {
    async updateCurrentUser(input): Promise<CurrentUser> {
      const result = await client.PATCH('/users/me', { body: input });
      throwOnError(result);
      if (result.data === undefined) {
        throw new Error(`L'API n'a renvoyé aucune donnée (HTTP ${result.response.status}).`);
      }
      return result.data;
    },

    async changePassword(input): Promise<void> {
      throwOnError(await client.POST('/users/me/password', { body: input }));
    },

    async deleteAccount(input): Promise<void> {
      throwOnError(await client.POST('/users/me/deletion', { body: input }));
    },
  };
}
