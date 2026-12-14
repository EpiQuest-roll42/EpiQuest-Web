import type { Repositories } from '../models/repositories/Repositories';
import { createApiClient } from '../models/repositories/apiClient';
import { createHttpAuthRepository } from '../models/repositories/httpAuthRepository';
import { createHttpEncounterRepository } from '../models/repositories/httpEncounterRepository';
import { createHttpMapRepository } from '../models/repositories/httpMapRepository';
import { createHttpCampaignRepository } from '../models/repositories/httpCampaignRepository';
import { createHttpCharacterRepository } from '../models/repositories/httpCharacterRepository';
import { createHttpDisplaySessionRepository } from '../models/repositories/httpDisplaySessionRepository';
import { createHttpPlayerRollRepository } from '../models/repositories/httpPlayerRollRepository';
import { createHttpPlayerSceneRepository } from '../models/repositories/httpPlayerSceneRepository';
import { createHttpSessionRepository } from '../models/repositories/httpSessionRepository';
import { createHttpSrdRepository } from '../models/repositories/httpSrdRepository';
import {
  createHttpCampaignSessionRepository,
  createHttpCombatRepository,
  createHttpDiceRepository,
  createHttpDocumentRepository,
  createHttpJournalRepository,
  createHttpPreparationRepositories,
  createHttpSceneRepository,
} from '../models/repositories/httpTableRepositories';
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
    { createMockCharacterRepository },
    { createMockDisplaySessionRepository },
    { createMockEncounterRepository },
    { createMockMapRepository },
    { createMockPlayerRollRepository },
    { createMockPlayerSceneRepository },
    { createMockSessionRepository },
    { createMockSrdRepository },
    { createMockUserRepository },
    { createMockUserState, createSignedOutMockUserState },
    table,
    { createMockTableState, isCharacterInCombat },
    { setMockDiceMode },
  ] = await Promise.all([
    import('../models/repositories/mockAuthRepository'),
    import('../models/repositories/mockCampaignRepository'),
    import('../models/repositories/mockCharacterRepository'),
    import('../models/repositories/mockDisplaySessionRepository'),
    import('../models/repositories/mockEncounterRepository'),
    import('../models/repositories/mockMapRepository'),
    import('../models/repositories/mockPlayerRollRepository'),
    import('../models/repositories/mockPlayerSceneRepository'),
    import('../models/repositories/mockSessionRepository'),
    import('../models/repositories/mockSrdRepository'),
    import('../models/repositories/mockUserRepository'),
    import('../models/repositories/mockUserState'),
    import('../models/repositories/mockTableRepositories'),
    import('../models/repositories/mockTableState'),
    import('../models/repositories/mockDice'),
  ]);
  setMockDiceMode('random');
  const tableState = createMockTableState();
  const characters = createMockCharacterRepository();
  tableState.syncCharacter = (characterId, live) => characters.syncFromTable(characterId, live);
  characters.setCombatLookup((characterId) => isCharacterInCombat(tableState, characterId));
  const campaigns = createMockCampaignRepository({ characters });
  const userState =
    mockSessionMode === 'anonymous' ? createSignedOutMockUserState() : createMockUserState();
  return {
    auth: createMockAuthRepository(userState, { loginDelayMs: MOCK_LOGIN_DELAY_MS }),
    campaigns,
    campaignSessions: table.createMockCampaignSessionRepository(tableState),
    characters,
    combats: table.createMockCombatRepository(tableState),
    dice: table.createMockTableDiceRepository(tableState),
    displaySessions: createMockDisplaySessionRepository(),
    documents: table.createMockDocumentRepository(tableState),
    encounters: createMockEncounterRepository(tableState),
    journal: table.createMockJournalRepository(tableState),
    maps: createMockMapRepository(tableState),
    ...table.createMockPreparationRepositories(tableState),
    playerRolls: createMockPlayerRollRepository(tableState),
    playerScenes: createMockPlayerSceneRepository(tableState),
    scenes: table.createMockSceneRepository(tableState),
    session: createMockSessionRepository(undefined, userState),
    srd: createMockSrdRepository(),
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
    campaignSessions: createHttpCampaignSessionRepository(client),
    characters: createHttpCharacterRepository(client),
    combats: createHttpCombatRepository(client),
    dice: createHttpDiceRepository(client),
    displaySessions: createHttpDisplaySessionRepository(client),
    documents: createHttpDocumentRepository(client),
    encounters: createHttpEncounterRepository(client),
    journal: createHttpJournalRepository(client),
    maps: createHttpMapRepository(client),
    ...createHttpPreparationRepositories(client),
    playerRolls: createHttpPlayerRollRepository(client),
    playerScenes: createHttpPlayerSceneRepository(client),
    scenes: createHttpSceneRepository(client),
    session: createHttpSessionRepository(client),
    srd: createHttpSrdRepository(client),
    users: createHttpUserRepository(client),
  };
}
