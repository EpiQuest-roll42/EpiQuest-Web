import { throwOnError, unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import type { MapRepository } from './MapRepository';

export type EditorMapRepository = Pick<
  MapRepository,
  | 'listMaps'
  | 'createMap'
  | 'getMap'
  | 'updateMap'
  | 'uploadMapBackground'
  | 'replaceMapGeometry'
  | 'updateDoor'
  | 'updateFog'
  | 'updateMapToken'
  | 'createMapTemplate'
  | 'updateMapTemplate'
  | 'deleteMapTemplate'
>;

export function createHttpMapRepository(client: ApiClient): EditorMapRepository {
  const mapPath = (mapId: string) => ({ params: { path: { mapId } } });
  return {
    async listMaps(campaignId, params) {
      return unwrap(
        await client.GET('/campaigns/{campaignId}/maps', {
          params: { path: { campaignId }, query: params ?? {} },
        }),
      );
    },
    async createMap(campaignId, input) {
      return unwrap(
        await client.POST('/campaigns/{campaignId}/maps', {
          params: { path: { campaignId } },
          body: input,
        }),
      );
    },
    async getMap(mapId) {
      return unwrap(await client.GET('/maps/{mapId}', mapPath(mapId)));
    },
    async updateMap(mapId, input) {
      return unwrap(await client.PATCH('/maps/{mapId}', { ...mapPath(mapId), body: input }));
    },
    async uploadMapBackground(mapId, file) {
      return unwrap(
        await client.PUT('/maps/{mapId}/background', {
          ...mapPath(mapId),
          body: { file: '' },
          bodySerializer: () => {
            const form = new FormData();
            form.append('file', file);
            return form;
          },
        }),
      );
    },
    async replaceMapGeometry(mapId, input, ifMatch) {
      return unwrap(
        await client.PUT('/maps/{mapId}/geometry', {
          params: { path: { mapId }, header: { 'If-Match': ifMatch } },
          body: input,
        }),
      );
    },
    async updateDoor(mapId, doorId, input) {
      return unwrap(
        await client.PATCH('/maps/{mapId}/doors/{doorId}', {
          params: { path: { mapId, doorId } },
          body: input,
        }),
      );
    },
    async updateFog(mapId, input) {
      return unwrap(await client.POST('/maps/{mapId}/fog', { ...mapPath(mapId), body: input }));
    },
    async createMapTemplate(mapId, input) {
      return unwrap(
        await client.POST('/maps/{mapId}/templates', { ...mapPath(mapId), body: input }),
      );
    },
    async updateMapTemplate(mapId, templateId, input) {
      return unwrap(
        await client.PATCH('/maps/{mapId}/templates/{templateId}', {
          params: { path: { mapId, templateId } },
          body: input,
        }),
      );
    },
    async deleteMapTemplate(mapId, templateId) {
      throwOnError(
        await client.DELETE('/maps/{mapId}/templates/{templateId}', {
          params: { path: { mapId, templateId } },
        }),
      );
    },
    async updateMapToken(mapId, tokenId, input) {
      return unwrap(
        await client.PATCH('/maps/{mapId}/tokens/{tokenId}', {
          params: { path: { mapId, tokenId } },
          body: input,
        }),
      );
    },
  };
}
