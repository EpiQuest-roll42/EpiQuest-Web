import { unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import type { CharacterRepository } from './CharacterRepository';

export type HttpCharacterRepository = Pick<
  CharacterRepository,
  | 'list'
  | 'get'
  | 'create'
  | 'getCreationOptions'
  | 'updateCreation'
  | 'finalizeCreation'
  | 'rollAbilityScores'
  | 'rollCheck'
  | 'takeRest'
  | 'adjustHitPoints'
  | 'getLevelUpOptions'
  | 'levelUp'
>;

export function createHttpCharacterRepository(client: ApiClient): HttpCharacterRepository {
  const path = (characterId: string) => ({ params: { path: { characterId } } });

  return {
    async list(params) {
      return unwrap(await client.GET('/characters', { params: { query: params ?? {} } }));
    },

    async get(characterId) {
      return unwrap(await client.GET('/characters/{characterId}', path(characterId)));
    },

    async create(input) {
      return unwrap(await client.POST('/characters', { body: input }));
    },

    async getCreationOptions(characterId, step) {
      return unwrap(
        await client.GET('/characters/{characterId}/creation/options', {
          params: { path: { characterId }, query: { step } },
        }),
      );
    },

    async updateCreation(characterId, input) {
      return unwrap(
        await client.PATCH('/characters/{characterId}/creation', {
          ...path(characterId),
          body: input,
        }),
      );
    },

    async finalizeCreation(characterId) {
      return unwrap(
        await client.POST('/characters/{characterId}/creation/finalize', path(characterId)),
      );
    },

    async rollAbilityScores(characterId) {
      return unwrap(
        await client.POST('/characters/{characterId}/creation/ability-rolls', path(characterId)),
      );
    },

    async rollCheck(characterId, input) {
      return unwrap(
        await client.POST('/characters/{characterId}/checks', {
          ...path(characterId),
          body: input,
        }),
      );
    },

    async takeRest(characterId, input) {
      return unwrap(
        await client.POST('/characters/{characterId}/rests', { ...path(characterId), body: input }),
      );
    },

    async adjustHitPoints(characterId, input) {
      return unwrap(
        await client.POST('/characters/{characterId}/hit-points', {
          ...path(characterId),
          body: input,
        }),
      );
    },

    async getLevelUpOptions(characterId) {
      return unwrap(
        await client.GET('/characters/{characterId}/level-up/options', path(characterId)),
      );
    },

    async levelUp(characterId, input) {
      return unwrap(
        await client.POST('/characters/{characterId}/level-up', {
          ...path(characterId),
          body: input,
        }),
      );
    },
  };
}
