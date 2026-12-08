import type { Repositories } from '../models/repositories/Repositories';
import { createApiClient } from '../models/repositories/apiClient';
import { createHttpAuthRepository } from '../models/repositories/httpAuthRepository';
import { createHttpCampaignRepository } from '../models/repositories/httpCampaignRepository';
import { createHttpDisplaySessionRepository } from '../models/repositories/httpDisplaySessionRepository';
import { createHttpPlayerRollRepository } from '../models/repositories/httpPlayerRollRepository';
import { createHttpPlayerSceneRepository } from '../models/repositories/httpPlayerSceneRepository';
import { createHttpSessionRepository } from '../models/repositories/httpSessionRepository';
import { createHttpUserRepository } from '../models/repositories/httpUserRepository';

const DEVELOPMENT_API_BASE_URL = 'http://localhost:3000/api/v1';

async function createMockRepositories(): Promise<Repositories> {
  const mockSessionMode = import.meta.env.VITE_MOCK_SESSION || undefined;
  if (
    mockSessionMode !== undefined &&
    mockSessionMode !== 'authenticated' &&
    mockSessionMode !== 'anonymous'
  ) {
    throw new Error('VITE_MOCK_SESSION doit valoir "authenticated" ou "anonymous".');
  }

  const [
    { createMockAuthRepository, MOCK_LOGIN_DELAY_MS },
    { createMockCampaignRepository },
    { createMockDisplaySessionRepository },
    { createMockPlayerRollRepository },
    { createMockPlayerSceneRepository },
    { createMockSessionRepository },
    { createMockUserRepository },
    { createMockUserState, createSignedOutMockUserState },
  ] = await Promise.all([
    import('../models/repositories/mockAuthRepository'),
    import('../models/repositories/mockCampaignRepository'),
    import('../models/repositories/mockDisplaySessionRepository'),
    import('../models/repositories/mockPlayerRollRepository'),
    import('../models/repositories/mockPlayerSceneRepository'),
    import('../models/repositories/mockSessionRepository'),
    import('../models/repositories/mockUserRepository'),
    import('../models/repositories/mockUserState'),
  ]);
  const userState =
    mockSessionMode === 'anonymous' ? createSignedOutMockUserState() : createMockUserState();
  return {
    auth: createMockAuthRepository(userState, { loginDelayMs: MOCK_LOGIN_DELAY_MS }),
    campaigns: createMockCampaignRepository(),
    displaySessions: createMockDisplaySessionRepository(),
    playerRolls: createMockPlayerRollRepository(),
    playerScenes: createMockPlayerSceneRepository(),
    session: createMockSessionRepository(undefined, userState),
    users: createMockUserRepository(userState),
  };
}

export async function createRepositories(): Promise<Repositories> {
  const mode = import.meta.env.VITE_API_MODE || undefined;

  if (mode === undefined || mode === 'mock') {
    if (!import.meta.env.DEV) {
      if (mode === 'mock') {
        throw new Error('VITE_API_MODE=mock est réservé au développement.');
      }
      throw new Error('VITE_API_MODE est obligatoire en production (valeurs : "http" ou "mock").');
    }
    return createMockRepositories();
  }

  if (mode !== 'http') {
    throw new Error(`VITE_API_MODE doit valoir "mock" ou "http" (valeur reçue : "${mode}").`);
  }

  const baseUrl = import.meta.env.VITE_API_BASE_URL;
  if (!baseUrl && !import.meta.env.DEV) {
    throw new Error('VITE_API_BASE_URL est obligatoire en production lorsque VITE_API_MODE=http.');
  }

  const client = createApiClient(baseUrl || DEVELOPMENT_API_BASE_URL);
  return {
    auth: createHttpAuthRepository(client),
    campaigns: createHttpCampaignRepository(client),
    displaySessions: createHttpDisplaySessionRepository(client),
    playerRolls: createHttpPlayerRollRepository(client),
    playerScenes: createHttpPlayerSceneRepository(client),
    session: createHttpSessionRepository(client),
    users: createHttpUserRepository(client),
  };
}
