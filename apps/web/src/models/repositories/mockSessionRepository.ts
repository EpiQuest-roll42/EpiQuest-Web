import type { CurrentUser, FieldError, LoginInput, Problem } from '../api/schema';
import { ApiError } from './ApiError';
import type { SessionRepository } from './SessionRepository';

const MOCK_USER: CurrentUser = {
  id: '00000000-0000-4000-8000-000000000001',
  username: 'RolePlayMaster',
  email: 'roleplaymaster@example.test',
  createdAt: '2026-11-02T18:15:00Z',
};

export const MOCK_LOGIN = { email: MOCK_USER.email, password: 'lanterne-demo' } as const;
export const MOCK_MAX_FAILED_LOGINS = 5;
const MOCK_LOGIN_DELAY_MS = 300;

function problem(status: number, type: string, title: string, errors?: FieldError[]): Problem {
  return { type, title, status, instance: '/auth/login', ...(errors ? { errors } : {}) };
}

export function createMockSessionRepository(
  currentUser: CurrentUser | null = MOCK_USER,
  { loginDelayMs = MOCK_LOGIN_DELAY_MS }: { loginDelayMs?: number } = {},
): SessionRepository {
  let user = currentUser === null ? null : structuredClone(currentUser);
  let failedLogins = 0;

  return {
    async getCurrentUser(): Promise<CurrentUser | null> {
      return user === null ? null : structuredClone(user);
    },

    async login(input: LoginInput): Promise<CurrentUser> {
      await new Promise((resolve) => setTimeout(resolve, loginDelayMs));

      const missing: FieldError[] = [];
      if (input.email.trim() === '') missing.push({ field: 'email', code: 'required' });
      if (input.password === '') missing.push({ field: 'password', code: 'required' });
      if (missing.length > 0) {
        throw new ApiError(problem(400, '/problems/validation-error', 'Bad Request', missing));
      }

      if (failedLogins >= MOCK_MAX_FAILED_LOGINS) {
        throw new ApiError(problem(429, '/problems/too-many-requests', 'Too Many Requests'));
      }

      const isDemoAccount =
        input.email.trim().toLowerCase() === MOCK_LOGIN.email &&
        input.password === MOCK_LOGIN.password;
      if (!isDemoAccount) {
        failedLogins += 1;
        throw new ApiError(problem(401, '/problems/unauthorized', 'Unauthorized'));
      }

      failedLogins = 0;
      user = structuredClone(MOCK_USER);
      return structuredClone(user);
    },
  };
}
