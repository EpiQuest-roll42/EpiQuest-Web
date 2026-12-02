import type { CurrentUser, LoginInput, RegisterInput } from '../api/schema';
import { ApiError } from './ApiError';
import type { ApiClient } from './apiClient';
import type { AuthRepository } from './AuthRepository';

export function createHttpAuthRepository(client: ApiClient): AuthRepository {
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

    async register(input: RegisterInput): Promise<CurrentUser> {
      const result = await client.POST('/auth/register', { body: input });
      const status = result.response.status;

      if (result.error !== undefined) {
        throw new ApiError(result.error);
      }
      if (result.data === undefined) {
        throw new Error(`L'API n'a renvoyé aucune donnée (HTTP ${status}).`);
      }
      return result.data;
    },

    async logout(): Promise<void> {
      const result = await client.POST('/auth/logout');

      if (result.error !== undefined) {
        throw new ApiError(result.error);
      }
    },
  };
}
