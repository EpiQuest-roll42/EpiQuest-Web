import { QueryClient } from '@tanstack/react-query';
import type {
  CampaignPlayerView,
  CurrentUser,
  InvitationPreview,
  Problem,
} from '../models/api/schema';
import type { AuthRepository } from '../models/repositories/AuthRepository';
import { ApiError } from '../models/repositories/ApiError';
import { createMockAuthRepository } from '../models/repositories/mockAuthRepository';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { createMockDisplaySessionRepository } from '../models/repositories/mockDisplaySessionRepository';
import { createMockEncounterRepository } from '../models/repositories/mockEncounterRepository';
import { createMockMapRepository } from '../models/repositories/mockMapRepository';
import { createMockPlayerRollRepository } from '../models/repositories/mockPlayerRollRepository';
import { createMockPlayerSceneRepository } from '../models/repositories/mockPlayerSceneRepository';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import { createMockSrdRepository } from '../models/repositories/mockSrdRepository';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
import {
  createMockCampaignSessionRepository,
  createMockCombatRepository,
  createMockDocumentRepository,
  createMockJournalRepository,
  createMockPreparationRepositories,
  createMockSceneRepository,
  createMockTableDiceRepository,
} from '../models/repositories/mockTableRepositories';
import { createMockTableState, isCharacterInCombat } from '../models/repositories/mockTableState';
import type { Repositories } from '../models/repositories/Repositories';

export const TEST_USER: CurrentUser = {
  id: '00000000-0000-4000-8000-000000000001',
  username: 'RolePlayMaster',
  email: 'roleplaymaster@example.test',
  createdAt: '2026-10-02T18:15:00Z',
};

export const TEST_INVITATION_PREVIEW: InvitationPreview = {
  campaignName: 'Le Bastion des Marées',
  gm: { id: '00000000-0000-4000-8300-000000000001', username: 'CapitaineAzur' },
  playerCount: 3,
};

export const TEST_JOINED_CAMPAIGN: CampaignPlayerView = {
  viewerRole: 'player',
  id: '00000000-0000-4000-8400-000000000001',
  name: TEST_INVITATION_PREVIEW.campaignName,
  gm: TEST_INVITATION_PREVIEW.gm,
  playerCount: 4,
  myCharacter: null,
  createdAt: '2026-11-05T19:00:00Z',
};

export function apiError(status: number, errors?: Problem['errors']): ApiError {
  return new ApiError({
    type: '/problems/test',
    title: 'Test',
    status,
    ...(errors === undefined ? {} : { errors }),
  });
}

export function createTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

export function createTestRepositories(overrides: Partial<Repositories> = {}): Repositories {
  const replaced = Object.fromEntries(
    Object.entries(overrides).filter(([, repository]) => repository !== undefined),
  );
  const tableState = createMockTableState();
  const characters = createMockCharacterRepository();
  tableState.syncCharacter = (characterId, live) => characters.syncFromTable(characterId, live);
  characters.setCombatLookup((characterId) => isCharacterInCombat(tableState, characterId));
  const campaigns = createMockCampaignRepository({ characters });
  return {
    auth: createMockAuthRepository(),
    campaigns,
    campaignSessions: createMockCampaignSessionRepository(tableState),
    characters,
    combats: createMockCombatRepository(tableState),
    dice: createMockTableDiceRepository(tableState),
    displaySessions: createMockDisplaySessionRepository(),
    documents: createMockDocumentRepository(tableState),
    encounters: createMockEncounterRepository(tableState),
    maps: createMockMapRepository(tableState),
    journal: createMockJournalRepository(tableState),
    ...createMockPreparationRepositories(tableState),
    playerRolls: createMockPlayerRollRepository(tableState),
    playerScenes: createMockPlayerSceneRepository(tableState),
    scenes: createMockSceneRepository(tableState),
    session: createMockSessionRepository(),
    srd: createMockSrdRepository(),
    users: createMockUserRepository(),
    ...replaced,
  };
}

type SignIn<Input> = (input: Input) => Promise<CurrentUser>;

export function signedOutAccount(
  methods: Partial<Pick<AuthRepository, 'login' | 'register'>>,
): Pick<Repositories, 'auth' | 'session'> {
  let currentUser: CurrentUser | null = null;

  function signIn<Input>(send: SignIn<Input>): SignIn<Input> {
    return async (input) => {
      currentUser = await send(input);
      return currentUser;
    };
  }

  function unused(name: string) {
    return async (): Promise<never> => {
      throw new Error(`${name} n'est pas utilisé par ce test.`);
    };
  }

  return {
    session: { getCurrentUser: async () => currentUser },
    auth: {
      login: methods.login === undefined ? unused('login') : signIn(methods.login),
      register: methods.register === undefined ? unused('register') : signIn(methods.register),
      logout: unused('logout'),
    },
  };
}
