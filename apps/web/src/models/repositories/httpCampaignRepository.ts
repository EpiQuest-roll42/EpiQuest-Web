import { unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import type { CampaignRepository } from './CampaignRepository';

export function createHttpCampaignRepository(client: ApiClient): CampaignRepository {
  return {
    async list(params) {
      return unwrap(await client.GET('/campaigns', { params: { query: params ?? {} } }));
    },

    async get(campaignId) {
      return unwrap(
        await client.GET('/campaigns/{campaignId}', { params: { path: { campaignId } } }),
      );
    },

    async create(input) {
      return unwrap(await client.POST('/campaigns', { body: input }));
    },

    async lookupInvitation(code) {
      return unwrap(await client.POST('/invitations/lookup', { body: { code } }));
    },

    async join(input) {
      return unwrap(await client.POST('/campaigns/join', { body: input }));
    },
  };
}
