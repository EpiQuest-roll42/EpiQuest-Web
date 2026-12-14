import { unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import type { SrdRepository } from './SrdRepository';

export type HttpSrdRepository = Pick<
  SrdRepository,
  | 'listSpecies'
  | 'getSpecies'
  | 'listClasses'
  | 'getClass'
  | 'getBackground'
  | 'listSpells'
  | 'listConditions'
  | 'listMonsters'
  | 'getMonster'
  | 'getAttribution'
>;

export function createHttpSrdRepository(client: ApiClient): HttpSrdRepository {
  return {
    async listSpecies(params) {
      return unwrap(await client.GET('/srd/species', { params: { query: params ?? {} } }));
    },

    async getSpecies(ruleId) {
      return unwrap(await client.GET('/srd/species/{ruleId}', { params: { path: { ruleId } } }));
    },

    async listClasses(params) {
      return unwrap(await client.GET('/srd/classes', { params: { query: params ?? {} } }));
    },

    async getClass(ruleId) {
      return unwrap(await client.GET('/srd/classes/{ruleId}', { params: { path: { ruleId } } }));
    },

    async listConditions(params) {
      return unwrap(await client.GET('/srd/conditions', { params: { query: params ?? {} } }));
    },

    async getBackground(ruleId) {
      return unwrap(
        await client.GET('/srd/backgrounds/{ruleId}', { params: { path: { ruleId } } }),
      );
    },

    async listSpells(params) {
      return unwrap(await client.GET('/srd/spells', { params: { query: params ?? {} } }));
    },

    async listMonsters(params) {
      return unwrap(await client.GET('/srd/monsters', { params: { query: params ?? {} } }));
    },

    async getMonster(ruleId) {
      return unwrap(await client.GET('/srd/monsters/{ruleId}', { params: { path: { ruleId } } }));
    },

    async getAttribution() {
      return unwrap(await client.GET('/srd/attribution'));
    },
  };
}
