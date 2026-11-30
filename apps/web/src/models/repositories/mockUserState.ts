import type { CurrentUser } from '../api/schema';

export const MOCK_USER_PASSWORD = 'SuperSecurePassword123!';

export const MOCK_USER: CurrentUser = {
  id: '00000000-0000-4000-8000-000000000001',
  username: 'RolePlayMaster',
  email: 'roleplaymaster@example.test',
  createdAt: '2026-11-02T18:15:00Z',
};

export interface MockUserAccount {
  user: CurrentUser;
  password: string;
}

export interface MockUserState {
  accounts: Map<string, MockUserAccount>;
  currentUserId: string | null;
  nextUserId: number;
}

export function createMockUserState(currentUser: CurrentUser | null = MOCK_USER): MockUserState {
  const user = currentUser === null ? null : structuredClone(currentUser);

  return {
    accounts: new Map(user === null ? [] : [[user.id, { user, password: MOCK_USER_PASSWORD }]]),
    currentUserId: user?.id ?? null,
    nextUserId: 2,
  };
}

export function findMockUserByEmail(
  state: MockUserState,
  email: string,
): MockUserAccount | undefined {
  const normalizedEmail = email.toLowerCase();
  return [...state.accounts.values()].find(
    (account) => account.user.email.toLowerCase() === normalizedEmail,
  );
}

export function findMockUserByUsername(
  state: MockUserState,
  username: string,
): MockUserAccount | undefined {
  const normalizedUsername = username.toLowerCase();
  return [...state.accounts.values()].find(
    (account) => account.user.username.toLowerCase() === normalizedUsername,
  );
}

export function getCurrentMockUser(state: MockUserState): MockUserAccount | undefined {
  return state.currentUserId === null ? undefined : state.accounts.get(state.currentUserId);
}
