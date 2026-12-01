import type { CurrentUser, FieldError, LoginInput, Problem } from '../api/schema';
import { ApiError } from './ApiError';
import type { SessionRepository } from './SessionRepository';
import {
  createMockUserState,
  findMockUserByEmail,
  getCurrentMockUser,
  MOCK_USER,
  MOCK_USER_PASSWORD,
  type MockUserState,
} from './mockUserState';

/**
 * Le compte de démonstration des données simulées : celui de l'état partagé
 * (`mockUserState`). Ce n'est pas un secret : ces données ne sont chargées qu'en
 * développement et ne figurent pas dans le build de production.
 */
export const MOCK_LOGIN = { email: MOCK_USER.email, password: MOCK_USER_PASSWORD } as const;
export const MOCK_MAX_FAILED_LOGINS = 5;
const MOCK_LOGIN_DELAY_MS = 300;

function problem(status: number, type: string, title: string, errors?: FieldError[]): Problem {
  return { type, title, status, instance: '/auth/login', ...(errors ? { errors } : {}) };
}

/**
 * Sans état partagé, le compte de démonstration existe toujours : un visiteur non
 * connecté (`currentUser` à `null`) peut s'y connecter.
 */
function createSessionState(currentUser: CurrentUser | null): MockUserState {
  const state = createMockUserState(currentUser ?? MOCK_USER);
  if (currentUser === null) {
    state.currentUserId = null;
  }
  return state;
}

export function createMockSessionRepository(
  currentUser: CurrentUser | null = MOCK_USER,
  sharedState?: MockUserState,
  { loginDelayMs = MOCK_LOGIN_DELAY_MS }: { loginDelayMs?: number } = {},
): SessionRepository {
  const state = sharedState ?? createSessionState(currentUser);
  let failedLogins = 0;

  return {
    async getCurrentUser(): Promise<CurrentUser | null> {
      const user = getCurrentMockUser(state)?.user;
      return user === undefined ? null : structuredClone(user);
    },

    async login(input: LoginInput): Promise<CurrentUser> {
      // Même délai pour toutes les réponses : le temps de réponse ne révèle pas si l'adresse existe.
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

      const account = findMockUserByEmail(state, input.email.trim());
      if (account === undefined || account.password !== input.password) {
        failedLogins += 1;
        throw new ApiError(problem(401, '/problems/unauthorized', 'Unauthorized'));
      }

      failedLogins = 0;
      state.currentUserId = account.user.id;
      return structuredClone(account.user);
    },
  };
}
