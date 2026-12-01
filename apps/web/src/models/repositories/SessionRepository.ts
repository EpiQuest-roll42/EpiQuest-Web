import type { CurrentUser, LoginInput } from '../api/schema';

export interface SessionRepository {
  login(input: LoginInput): Promise<CurrentUser>;
  getCurrentUser(): Promise<CurrentUser | null>;
}
