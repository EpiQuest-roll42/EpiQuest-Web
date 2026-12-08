import type { CurrentUser, FieldError } from '../api/schema';
import { clone, mockApiError } from './mockApi';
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
        throw mockApiError(400, 'One or more validation errors occurred.', '/auth/login', missing);
      }

      if (failedLogins >= MOCK_MAX_FAILED_LOGINS) {
        throw mockApiError(429, 'Too many failed login attempts.', '/auth/login');
      }

      const account = findMockUserByEmail(state, input.email.trim());
      if (account === undefined || account.password !== input.password) {
        failedLogins += 1;
        throw mockApiError(401, 'The email or password is incorrect.', '/auth/login');
      }

      failedLogins = 0;
      state.currentUserId = account.user.id;
      return clone(account.user);
    },

    async register(input): Promise<CurrentUser> {
      if (findMockUserByEmail(state, input.email) !== undefined) {
        throw mockApiError(409, 'The email address is already in use.', '/auth/register', [
          { field: 'email', code: 'already_taken' },
        ]);
      }
      if (findMockUserByUsername(state, input.username) !== undefined) {
        throw mockApiError(409, 'The username is already in use.', '/auth/register', [
          { field: 'username', code: 'already_taken' },
        ]);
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
        throw mockApiError(401, 'Authentication is required.', '/auth/logout');
      }
      state.currentUserId = null;
    },
  };
}
