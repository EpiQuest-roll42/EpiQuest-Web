import type { CurrentUser, FieldError, Problem } from '../api/schema';
import { ApiError } from './ApiError';
import type { AuthRepository } from './AuthRepository';
import {
  createMockUserState,
  findMockUserByEmail,
  findMockUserByUsername,
  MOCK_USER,
  MOCK_USER_PASSWORD,
  type MockUserState,
} from './mockUserState';

export const MOCK_LOGIN = { email: MOCK_USER.email, password: MOCK_USER_PASSWORD } as const;
export const MOCK_MAX_FAILED_LOGINS = 5;
export const MOCK_LOGIN_DELAY_MS = 300;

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
  { loginDelayMs = 0 }: { loginDelayMs?: number } = {},
): AuthRepository {
  let failedLogins = 0;

  return {
    async login(input): Promise<CurrentUser> {
      await new Promise((resolve) => setTimeout(resolve, loginDelayMs));

      const missing: FieldError[] = [];
      if (input.email.trim() === '') missing.push({ field: 'email', code: 'required' });
      if (input.password === '') missing.push({ field: 'password', code: 'required' });
      if (missing.length > 0) {
        throw new ApiError({
          type: '/problems/validation-error',
          title: 'Bad Request',
          status: 400,
          detail: 'One or more validation errors occurred.',
          instance: '/auth/login',
          errors: missing,
        });
      }

      if (failedLogins >= MOCK_MAX_FAILED_LOGINS) {
        throw new ApiError(
          createProblem(
            429,
            '/problems/too-many-requests',
            'Too Many Requests',
            'Too many failed login attempts.',
            '/auth/login',
          ),
        );
      }

      const account = findMockUserByEmail(state, input.email.trim());
      if (account === undefined || account.password !== input.password) {
        failedLogins += 1;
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

      failedLogins = 0;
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
