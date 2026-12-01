import type { CurrentUser, Problem } from '../api/schema';
import { ApiError } from './ApiError';
import type { AuthRepository } from './AuthRepository';
import {
  createMockUserState,
  findMockUserByEmail,
  findMockUserByUsername,
  type MockUserState,
} from './mockUserState';

function createProblem(
  status: number,
  type: string,
  title: string,
  detail: string,
  instance: string,
  field?: string,
): Problem {
  return {
    type,
    title,
    status,
    detail,
    instance,
    ...(field === undefined ? {} : { errors: [{ field, code: 'already_taken' }] }),
  };
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function createUserId(sequence: number): string {
  return `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`;
}

function getNextUserId(state: MockUserState): string {
  let sequence = state.nextUserId;
  let id = createUserId(sequence);
  while (state.accounts.has(id)) {
    sequence += 1;
    id = createUserId(sequence);
  }
  state.nextUserId = sequence + 1;
  return id;
}

export function createMockAuthRepository(
  state: MockUserState = createMockUserState(),
): AuthRepository {
  return {
    async login(input): Promise<CurrentUser> {
      const account = findMockUserByEmail(state, input.email);
      if (account === undefined || account.password !== input.password) {
        throw new ApiError(
          createProblem(
            401,
            '/problems/unauthorized',
            'Unauthorized',
            'The email or password is incorrect.',
            '/auth/login',
          ),
        );
      }

      state.currentUserId = account.user.id;
      return clone(account.user);
    },

    async register(input): Promise<CurrentUser> {
      if (findMockUserByEmail(state, input.email) !== undefined) {
        throw new ApiError(
          createProblem(
            409,
            '/problems/conflict',
            'Conflict',
            'The email address is already in use.',
            '/auth/register',
            'email',
          ),
        );
      }
      if (findMockUserByUsername(state, input.username) !== undefined) {
        throw new ApiError(
          createProblem(
            409,
            '/problems/conflict',
            'Conflict',
            'The username is already in use.',
            '/auth/register',
            'username',
          ),
        );
      }

      const user: CurrentUser = {
        id: getNextUserId(state),
        username: input.username,
        email: input.email,
        createdAt: new Date().toISOString(),
      };
      state.accounts.set(user.id, { user, password: input.password });
      state.currentUserId = user.id;
      return clone(user);
    },

    async logout(): Promise<void> {
      if (state.currentUserId === null) {
        throw new ApiError(
          createProblem(
            401,
            '/problems/unauthorized',
            'Unauthorized',
            'Authentication is required.',
            '/auth/logout',
          ),
        );
      }
      state.currentUserId = null;
    },
  };
}
