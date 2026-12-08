import type { CurrentUser } from '../api/schema';
import { clone } from './mockApi';
import { MOCK_DEMO_CREATED_AT, MOCK_DEMO_OTHER_GAME_MASTER, MOCK_DEMO_USER } from './mockDemoData';

export const MOCK_USER_PASSWORD = 'SuperSecurePassword123!';

export const MOCK_USER: CurrentUser = MOCK_DEMO_USER;

export const MOCK_OTHER_USER: CurrentUser = {
  ...MOCK_DEMO_OTHER_GAME_MASTER,
  email: 'gardiennedesbrumes@example.test',
  createdAt: MOCK_DEMO_CREATED_AT,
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
  const user = currentUser === null ? null : clone(currentUser);
  const users = [clone(MOCK_OTHER_USER), ...(user === null ? [] : [user])];

  return {
    accounts: new Map(
      users.map((account) => [account.id, { user: account, password: MOCK_USER_PASSWORD }]),
    ),
    currentUserId: user?.id ?? null,
    nextUserId: 2,
  };
}

export function createSignedOutMockUserState(): MockUserState {
  const state = createMockUserState();
  state.currentUserId = null;
  return state;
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
