import type { CurrentUser } from '../api/schema';
import type { ApiError } from './ApiError';
import { clone, mockApiError } from './mockApi';
import type { UserRepository } from './UserRepository';
import {
  createMockUserState,
  findMockUserByUsername,
  getCurrentMockUser,
  type MockUserState,
} from './mockUserState';

function createAuthenticationError(instance: string): ApiError {
  return mockApiError(401, 'Authentication is required.', instance);
}

function createInvalidCredentialsError(instance: string): ApiError {
  return mockApiError(400, 'The current password is incorrect.', instance, [
    { field: 'currentPassword', code: 'invalid_credentials' },
  ]);
}

export function createMockUserRepository(
  state: MockUserState = createMockUserState(),
): UserRepository {
  function requireCurrentAccount(instance: string) {
    const account = getCurrentMockUser(state);
    if (account === undefined) {
      throw createAuthenticationError(instance);
    }
    return account;
  }

  return {
    async updateCurrentUser(input): Promise<CurrentUser> {
      const instance = '/users/me';
      const account = requireCurrentAccount(instance);

      const usernameOwner =
        input.username === undefined ? undefined : findMockUserByUsername(state, input.username);
      if (usernameOwner !== undefined && usernameOwner.user.id !== account.user.id) {
        throw mockApiError(409, 'The username is already in use.', instance, [
          { field: 'username', code: 'already_taken' },
        ]);
      }

      account.user = {
        ...account.user,
        ...(input.username === undefined ? {} : { username: input.username }),
      };
      return clone(account.user);
    },

    async changePassword(input): Promise<void> {
      const account = requireCurrentAccount('/users/me/password');
      if (input.currentPassword !== account.password) {
        throw createInvalidCredentialsError('/users/me/password');
      }
      if (input.newPassword.length < 12) {
        throw mockApiError(
          400,
          'The new password must contain between 12 and 128 characters.',
          '/users/me/password',
          [{ field: 'newPassword', code: 'too_short', params: { min: 12 } }],
        );
      }
      if (input.newPassword.length > 128) {
        throw mockApiError(
          400,
          'The new password must contain between 12 and 128 characters.',
          '/users/me/password',
          [{ field: 'newPassword', code: 'too_long', params: { max: 128 } }],
        );
      }
      account.password = input.newPassword;
    },

    async deleteAccount(input): Promise<void> {
      const instance = '/users/me/deletion';
      const account = requireCurrentAccount(instance);
      if (input.currentPassword !== account.password) {
        throw createInvalidCredentialsError(instance);
      }
      state.accounts.delete(account.user.id);
      state.currentUserId = null;
    },
  };
}
