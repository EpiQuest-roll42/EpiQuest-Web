import type { CurrentUser } from '../api/schema';
import type { SessionRepository } from './SessionRepository';
import {
  createMockUserState,
  getCurrentMockUser,
  MOCK_USER,
  type MockUserState,
} from './mockUserState';

export function createMockSessionRepository(
  currentUser: CurrentUser | null = MOCK_USER,
  sharedState?: MockUserState,
): SessionRepository {
  const state = sharedState ?? createMockUserState(currentUser);

  return {
    async getCurrentUser(): Promise<CurrentUser | null> {
      const user = getCurrentMockUser(state)?.user;
      return user === undefined ? null : structuredClone(user);
    },
  };
}
