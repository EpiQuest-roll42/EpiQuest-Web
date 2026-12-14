import { throwOnError, unwrap } from './apiResult';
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

    async update(campaignId, input) {
      return unwrap(
        await client.PATCH('/campaigns/{campaignId}', {
          params: { path: { campaignId } },
          body: input,
        }),
      );
    },

    async remove(campaignId) {
      throwOnError(
        await client.DELETE('/campaigns/{campaignId}', { params: { path: { campaignId } } }),
      );
    },

    async getInvitation(campaignId) {
      return unwrap(
        await client.GET('/campaigns/{campaignId}/invitation', {
          params: { path: { campaignId } },
        }),
      );
    },

    async listMembers(campaignId, params) {
      return unwrap(
        await client.GET('/campaigns/{campaignId}/members', {
          params: { path: { campaignId }, query: params ?? {} },
        }),
      );
    },

    async setMyCharacter(campaignId, input) {
      return unwrap(
        await client.PUT('/campaigns/{campaignId}/members/me/character', {
          params: { path: { campaignId } },
          body: input,
        }),
      );
    },

    async removeMember(campaignId, userId) {
      throwOnError(
        await client.DELETE('/campaigns/{campaignId}/members/{userId}', {
          params: { path: { campaignId, userId } },
        }),
      );
    },

    async leave(campaignId) {
      throwOnError(
        await client.POST('/campaigns/{campaignId}/leave', { params: { path: { campaignId } } }),
      );
    },
  };
}
