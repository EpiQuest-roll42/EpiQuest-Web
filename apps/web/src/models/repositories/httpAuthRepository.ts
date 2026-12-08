import type { CurrentUser, LoginInput, RegisterInput } from '../api/schema';
import { throwOnError, unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import type { AuthRepository } from './AuthRepository';

export function createHttpAuthRepository(client: ApiClient): AuthRepository {
  return {
    async login(input: LoginInput): Promise<CurrentUser> {
      return unwrap(await client.POST('/auth/login', { body: input }));
    },

    async register(input: RegisterInput): Promise<CurrentUser> {
      return unwrap(await client.POST('/auth/register', { body: input }));
    },

    async logout(): Promise<void> {
      throwOnError(await client.POST('/auth/logout'));
    },
  };
}
