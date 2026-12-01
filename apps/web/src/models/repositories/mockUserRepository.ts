import type { CurrentUser, Problem } from '../api/schema';
import { ApiError } from './ApiError';
import type { UserRepository } from './UserRepository';
import {
  createMockUserState,
  findMockUserByEmail,
  findMockUserByUsername,
  getCurrentMockUser,
  type MockUserState,
} from './mockUserState';

function createProblem(
  status: number,
  type: string,
  title: string,
  detail: string,
  instance: string,
  errors?: Problem['errors'],
): Problem {
  return {
    type,
    title,
    status,
    detail,
    instance,
    ...(errors === undefined ? {} : { errors }),
  };
}

function createAuthenticationError(instance: string): ApiError {
  return new ApiError(
    createProblem(
      401,
      '/problems/unauthorized',
      'Unauthorized',
      'Authentication is required.',
      instance,
    ),
  );
}

function createInvalidCredentialsError(instance: string): ApiError {
  return new ApiError(
    createProblem(
      400,
      '/problems/validation-error',
      'Bad Request',
      'The current password is incorrect.',
      instance,
      [{ field: 'currentPassword', code: 'invalid_credentials' }],
    ),
  );
}

function clone<T>(value: T): T {
  return structuredClone(value);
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

      if (
        input.email !== undefined &&
        input.email.toLowerCase() !== account.user.email.toLowerCase()
      ) {
        if (input.currentPassword === undefined) {
          throw new ApiError(
            createProblem(
              400,
              '/problems/validation-error',
              'Bad Request',
              'A current password is required to change the email address.',
              instance,
              [{ field: 'currentPassword', code: 'password_required' }],
            ),
          );
        }
        if (input.currentPassword !== account.password) {
          throw createInvalidCredentialsError(instance);
        }
      }

      const emailOwner =
        input.email === undefined ? undefined : findMockUserByEmail(state, input.email);
      if (emailOwner !== undefined && emailOwner.user.id !== account.user.id) {
        throw new ApiError(
          createProblem(
            409,
            '/problems/conflict',
            'Conflict',
            'The email address is already in use.',
            instance,
            [{ field: 'email', code: 'already_taken' }],
          ),
        );
      }
      const usernameOwner =
        input.username === undefined ? undefined : findMockUserByUsername(state, input.username);
      if (usernameOwner !== undefined && usernameOwner.user.id !== account.user.id) {
        throw new ApiError(
          createProblem(
            409,
            '/problems/conflict',
            'Conflict',
            'The username is already in use.',
            instance,
            [{ field: 'username', code: 'already_taken' }],
          ),
        );
      }

      account.user = {
        ...account.user,
        ...(input.username === undefined ? {} : { username: input.username }),
        ...(input.email === undefined ? {} : { email: input.email }),
      };
      return clone(account.user);
    },

    async changePassword(input): Promise<void> {
      const account = requireCurrentAccount('/users/me/password');
      if (input.currentPassword !== account.password) {
        throw createInvalidCredentialsError('/users/me/password');
      }
      if (input.newPassword.length < 12) {
        throw new ApiError(
          createProblem(
            400,
            '/problems/validation-error',
            'Bad Request',
            'The new password must contain between 12 and 128 characters.',
            '/users/me/password',
            [{ field: 'newPassword', code: 'too_short', params: { min: 12 } }],
          ),
        );
      }
      if (input.newPassword.length > 128) {
        throw new ApiError(
          createProblem(
            400,
            '/problems/validation-error',
            'Bad Request',
            'The new password must contain between 12 and 128 characters.',
            '/users/me/password',
            [{ field: 'newPassword', code: 'too_long', params: { max: 128 } }],
          ),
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
