import type { CampaignRepository } from '../models/repositories/CampaignRepository';
import type { CampaignSummary, CampaignSummaryPage } from '../models/api/schema';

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

export function createCampaignsWithList(list: CampaignRepository['list']): CampaignRepository {
  function unused(name: string) {
    return async (): Promise<never> => {
      throw new Error(`${name} is not used by the campaign-list ViewModel.`);
    };
  }
  return {
    list,
    get: unused('get'),
    create: unused('create'),
    lookupInvitation: unused('lookupInvitation'),
    join: unused('join'),
    update: unused('update'),
    remove: unused('remove'),
    getInvitation: unused('getInvitation'),
    listMembers: unused('listMembers'),
    setMyCharacter: unused('setMyCharacter'),
    removeMember: unused('removeMember'),
    leave: unused('leave'),
  };
}
