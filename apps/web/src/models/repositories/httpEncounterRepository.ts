import { throwOnError, unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import type { EncounterRepository } from './EncounterRepository';

export function createHttpEncounterRepository(client: ApiClient): EncounterRepository {
  const path = (encounterId: string) => ({ params: { path: { encounterId } } });
  return {
    async list(campaignId) {
      return unwrap(
        await client.GET('/campaigns/{campaignId}/encounters', {
          params: { path: { campaignId }, query: { limit: 50 } },
        }),
      );
    },
    async create(campaignId, input) {
      return unwrap(
        await client.POST('/campaigns/{campaignId}/encounters', {
          params: { path: { campaignId } },
          body: input,
        }),
      );
    },
    async get(encounterId) {
      return unwrap(await client.GET('/encounters/{encounterId}', path(encounterId)));
    },
    async update(encounterId, input) {
      return unwrap(
        await client.PATCH('/encounters/{encounterId}', { ...path(encounterId), body: input }),
      );
    },
    async remove(encounterId) {
      throwOnError(await client.DELETE('/encounters/{encounterId}', path(encounterId)));
    },
    async place(encounterId, input) {
      return unwrap(
        await client.POST('/encounters/{encounterId}/place', {
          ...path(encounterId),
          body: input,
        }),
      );
    },
  };
}
