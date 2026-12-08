import type { CampaignRepository } from '../models/repositories/CampaignRepository';
import { createMockDisplaySessionRepository } from '../models/repositories/mockDisplaySessionRepository';
import { createMockPlayerRollRepository } from '../models/repositories/mockPlayerRollRepository';
import { createMockPlayerSceneRepository } from '../models/repositories/mockPlayerSceneRepository';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import type { CampaignSummary, CampaignSummaryPage } from '../models/api/schema';
import type { Repositories } from '../models/repositories/Repositories';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';

export const campaignSummary: CampaignSummary = {
  id: '00000000-0000-4000-8000-000000000011',
  name: 'La Mine perdue',
  myRole: 'gm',
  gm: {
    id: '00000000-0000-4000-8000-000000000001',
    username: 'RolePlayMaster',
  },
  playerCount: 2,
  updatedAt: '2026-11-02T18:15:00Z',
};

export const campaignPage: CampaignSummaryPage = {
  items: [campaignSummary],
  nextCursor: null,
};

export function createRepositoriesWithList(list: CampaignRepository['list']): Repositories {
  return {
    campaigns: {
      list,
      async get() {
        throw new Error('get is not used by the campaign-list ViewModel.');
      },
      async create() {
        throw new Error('create is not used by the campaign-list ViewModel.');
      },
      async lookupInvitation() {
        throw new Error('lookupInvitation is not used by the campaign-list ViewModel.');
      },
      async join() {
        throw new Error('join is not used by the campaign-list ViewModel.');
      },
    },
    displaySessions: createMockDisplaySessionRepository(),
    playerRolls: createMockPlayerRollRepository(),
    playerScenes: createMockPlayerSceneRepository(),
    users: createMockUserRepository(),
    session: createMockSessionRepository(null),
    auth: {
      async login() {
        throw new Error('login is not used by the campaign-list ViewModel.');
      },
      async register() {
        throw new Error('register is not used by the campaign-list ViewModel.');
      },
      async logout() {
        throw new Error('logout is not used by the campaign-list ViewModel.');
      },
    },
  };
}
