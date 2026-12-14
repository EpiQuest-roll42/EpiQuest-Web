import type { DisplaySessionCreated } from '../api/schema';
import type { DisplaySessionRepository } from './DisplaySessionRepository';
import { clone } from './mockApi';

const DISPLAY_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const MOCK_DISPLAY_SESSION: Omit<DisplaySessionCreated, 'expiresAt'> = {
  id: '00000000-0000-4000-8000-000000000051',
  token: 'mock-display-session-token',
};

export function createMockDisplaySessionRepository(): DisplaySessionRepository {
  return {
    async create() {
      return {
        ...clone(MOCK_DISPLAY_SESSION),
        expiresAt: new Date(Date.now() + DISPLAY_SESSION_TTL_MS).toISOString(),
      };
    },
  };
}
