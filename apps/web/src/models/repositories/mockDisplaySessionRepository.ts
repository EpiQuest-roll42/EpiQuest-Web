import type { DisplaySessionCreated } from '../api/schema';
import type { DisplaySessionRepository } from './DisplaySessionRepository';

const MOCK_DISPLAY_SESSION: DisplaySessionCreated = {
  id: '00000000-0000-4000-8000-000000000051',
  token: 'mock-display-session-token',
  expiresAt: '2026-11-03T22:00:00Z',
};

export function createMockDisplaySessionRepository(): DisplaySessionRepository {
  return {
    async create() {
      return structuredClone(MOCK_DISPLAY_SESSION);
    },
  };
}
