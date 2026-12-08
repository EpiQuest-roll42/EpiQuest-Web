import type { CurrentUser } from '../api/schema';
import { throwOnError, unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import type { UserRepository } from './UserRepository';

export function createHttpUserRepository(client: ApiClient): UserRepository {
  return {
    async updateCurrentUser(input): Promise<CurrentUser> {
      return unwrap(await client.PATCH('/users/me', { body: input }));
    },

    async changePassword(input): Promise<void> {
      throwOnError(await client.POST('/users/me/password', { body: input }));
    },

    async deleteAccount(input): Promise<void> {
      throwOnError(await client.POST('/users/me/deletion', { body: input }));
    },
  };
}
