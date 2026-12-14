import { throwOnError, unwrap } from './apiResult';
import type { ApiClient } from './apiClient';
import type { CampaignSessionRepository } from './CampaignSessionRepository';
import type { CombatRepository } from './CombatRepository';
import type { DiceRepository } from './DiceRepository';
import type { DocumentRepository } from './DocumentRepository';
import type { JournalRepository } from './JournalRepository';
import type {
  GmNoteRepository,
  LocationRepository,
  NpcRepository,
  QuestRepository,
} from './PreparationRepository';
import type { SceneRepository } from './SceneRepository';

export function createHttpSceneRepository(client: ApiClient): SceneRepository {
  return {
    async getScene(campaignId) {
      return unwrap(
        await client.GET('/campaigns/{campaignId}/scene', { params: { path: { campaignId } } }),
      );
    },
    async setActiveMap(campaignId, input) {
      return unwrap(
        await client.PUT('/campaigns/{campaignId}/scene', {
          params: { path: { campaignId } },
          body: input,
        }),
      );
    },
  };
}

export function createHttpCampaignSessionRepository(client: ApiClient): CampaignSessionRepository {
  return {
    async listSessions(campaignId, params) {
      return unwrap(
        await client.GET('/campaigns/{campaignId}/sessions', {
          params: { path: { campaignId }, query: params ?? {} },
        }),
      );
    },
    async startSession(campaignId) {
      return unwrap(
        await client.POST('/campaigns/{campaignId}/sessions', { params: { path: { campaignId } } }),
      );
    },
    async endSession(campaignId) {
      return unwrap(
        await client.POST('/campaigns/{campaignId}/sessions/current/end', {
          params: { path: { campaignId } },
        }),
      );
    },
  };
}

export function createHttpJournalRepository(client: ApiClient): JournalRepository {
  return {
    async listJournal(campaignId, params) {
      return unwrap(
        await client.GET('/campaigns/{campaignId}/journal', {
          params: { path: { campaignId }, query: params ?? {} },
        }),
      );
    },
  };
}

export function createHttpDocumentRepository(client: ApiClient): DocumentRepository {
  const documentPath = (documentId: string) => ({ params: { path: { documentId } } });
  return {
    async listDocuments(campaignId, params) {
      return unwrap(
        await client.GET('/campaigns/{campaignId}/documents', {
          params: { path: { campaignId }, query: params ?? {} },
        }),
      );
    },
    async createDocument(campaignId, input) {
      return unwrap(
        await client.POST('/campaigns/{campaignId}/documents', {
          params: { path: { campaignId } },
          body: input,
        }),
      );
    },
    async updateDocument(documentId, input) {
      return unwrap(
        await client.PATCH('/documents/{documentId}', { ...documentPath(documentId), body: input }),
      );
    },
    async deleteDocument(documentId) {
      throwOnError(await client.DELETE('/documents/{documentId}', documentPath(documentId)));
    },
    async revealDocument(documentId) {
      return unwrap(await client.POST('/documents/{documentId}/reveal', documentPath(documentId)));
    },
    async hideDocument(documentId) {
      return unwrap(await client.POST('/documents/{documentId}/hide', documentPath(documentId)));
    },
    async showDocumentOnDisplay(campaignId, input) {
      return unwrap(
        await client.PUT('/campaigns/{campaignId}/scene/document', {
          params: { path: { campaignId } },
          body: input,
        }),
      );
    },
  };
}

export function createHttpDiceRepository(client: ApiClient): DiceRepository {
  return {
    async roll(input) {
      return unwrap(await client.POST('/rolls', { body: input }));
    },
    async get(rollId) {
      return unwrap(await client.GET('/rolls/{rollId}', { params: { path: { rollId } } }));
    },
    async listCampaignRolls(campaignId, params) {
      return unwrap(
        await client.GET('/campaigns/{campaignId}/rolls', {
          params: { path: { campaignId }, query: params ?? {} },
        }),
      );
    },
  };
}

export function createHttpCombatRepository(client: ApiClient): CombatRepository {
  const actionPath = (combatId: string, actionId: string) => ({
    params: { path: { combatId, actionId } },
  });
  return {
    async getCombat(combatId) {
      return unwrap(await client.GET('/combats/{combatId}', { params: { path: { combatId } } }));
    },
    async startCombat(mapId, input) {
      return unwrap(
        await client.POST('/maps/{mapId}/combats', { params: { path: { mapId } }, body: input }),
      );
    },
    async endCombat(combatId) {
      return unwrap(
        await client.POST('/combats/{combatId}/end', { params: { path: { combatId } } }),
      );
    },
    async nextTurn(combatId) {
      return unwrap(
        await client.POST('/combats/{combatId}/next-turn', { params: { path: { combatId } } }),
      );
    },
    async proposeAction(combatId, input) {
      return unwrap(
        await client.POST('/combats/{combatId}/actions', {
          params: { path: { combatId } },
          body: input,
        }),
      );
    },
    async updatePendingAction(combatId, actionId, input) {
      return unwrap(
        await client.PATCH('/combats/{combatId}/actions/{actionId}', {
          ...actionPath(combatId, actionId),
          body: input,
        }),
      );
    },
    async applyAction(combatId, actionId) {
      return unwrap(
        await client.POST(
          '/combats/{combatId}/actions/{actionId}/apply',
          actionPath(combatId, actionId),
        ),
      );
    },
    async cancelAction(combatId, actionId) {
      return unwrap(
        await client.POST(
          '/combats/{combatId}/actions/{actionId}/cancel',
          actionPath(combatId, actionId),
        ),
      );
    },
    async undoAction(combatId, actionId) {
      return unwrap(
        await client.POST(
          '/combats/{combatId}/actions/{actionId}/undo',
          actionPath(combatId, actionId),
        ),
      );
    },
  };
}

export interface HttpPreparationRepositories {
  notes: GmNoteRepository;
  npcs: NpcRepository;
  locations: LocationRepository;
  quests: QuestRepository;
}

export function createHttpPreparationRepositories(client: ApiClient): HttpPreparationRepositories {
  const campaign = (campaignId: string, query?: { cursor?: string; limit?: number }) => ({
    params: { path: { campaignId }, query: query ?? {} },
  });
  const inCampaign = (campaignId: string) => ({ params: { path: { campaignId } } });
  return {
    notes: {
      async list(campaignId, params) {
        return unwrap(
          await client.GET('/campaigns/{campaignId}/notes', campaign(campaignId, params)),
        );
      },
      async create(campaignId, input) {
        return unwrap(
          await client.POST('/campaigns/{campaignId}/notes', {
            ...inCampaign(campaignId),
            body: input,
          }),
        );
      },
      async update(noteId, input) {
        return unwrap(
          await client.PATCH('/notes/{noteId}', { params: { path: { noteId } }, body: input }),
        );
      },
      async remove(noteId) {
        throwOnError(await client.DELETE('/notes/{noteId}', { params: { path: { noteId } } }));
      },
    },
    npcs: {
      async list(campaignId, params) {
        return unwrap(
          await client.GET('/campaigns/{campaignId}/npcs', campaign(campaignId, params)),
        );
      },
      async create(campaignId, input) {
        return unwrap(
          await client.POST('/campaigns/{campaignId}/npcs', {
            ...inCampaign(campaignId),
            body: input,
          }),
        );
      },
      async update(npcId, input) {
        return unwrap(
          await client.PATCH('/npcs/{npcId}', { params: { path: { npcId } }, body: input }),
        );
      },
      async remove(npcId) {
        throwOnError(await client.DELETE('/npcs/{npcId}', { params: { path: { npcId } } }));
      },
    },
    locations: {
      async list(campaignId, params) {
        return unwrap(
          await client.GET('/campaigns/{campaignId}/locations', campaign(campaignId, params)),
        );
      },
      async create(campaignId, input) {
        return unwrap(
          await client.POST('/campaigns/{campaignId}/locations', {
            ...inCampaign(campaignId),
            body: input,
          }),
        );
      },
      async update(locationId, input) {
        return unwrap(
          await client.PATCH('/locations/{locationId}', {
            params: { path: { locationId } },
            body: input,
          }),
        );
      },
      async remove(locationId) {
        throwOnError(
          await client.DELETE('/locations/{locationId}', { params: { path: { locationId } } }),
        );
      },
    },
    quests: {
      async list(campaignId, params) {
        return unwrap(
          await client.GET('/campaigns/{campaignId}/quests', campaign(campaignId, params)),
        );
      },
      async create(campaignId, input) {
        return unwrap(
          await client.POST('/campaigns/{campaignId}/quests', {
            ...inCampaign(campaignId),
            body: input,
          }),
        );
      },
      async update(questId, input) {
        return unwrap(
          await client.PATCH('/quests/{questId}', { params: { path: { questId } }, body: input }),
        );
      },
      async remove(questId) {
        throwOnError(await client.DELETE('/quests/{questId}', { params: { path: { questId } } }));
      },
    },
  };
}
