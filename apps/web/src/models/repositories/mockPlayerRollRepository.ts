import type { RollResult } from '../api/schema';
import { PLAYER_DISPLAY_ROLL_LIMIT, type PlayerRollRepository } from './PlayerRollRepository';
import { createMockRollResult } from './mockDice';
import { MOCK_DEMO_CHARACTER, MOCK_DEMO_IDS } from './mockDemoData';
import { clone, mockApiError } from './mockApi';
import type { MockTableState } from './mockTableState';

const DEMO_PUBLIC_ROLLS: RollResult[] = [
  {
    ...createMockRollResult('1d20+4', {
      id: MOCK_DEMO_IDS.playerPublicRoll1,
      visibility: 'public',
      character: { id: MOCK_DEMO_CHARACTER.id, name: MOCK_DEMO_CHARACTER.name },
      campaignId: MOCK_DEMO_IDS.gameMasterCampaign,
      seed: 1,
    }),
    createdAt: '2026-12-02T15:58:00Z',
  },
  {
    ...createMockRollResult('2d6+3', {
      id: MOCK_DEMO_IDS.playerPublicRoll2,
      visibility: 'public',
      character: { id: MOCK_DEMO_CHARACTER.id, name: MOCK_DEMO_CHARACTER.name },
      campaignId: MOCK_DEMO_IDS.gameMasterCampaign,
      seed: 2,
    }),
    createdAt: '2026-12-02T15:55:00Z',
  },
  {
    ...createMockRollResult('1d20+2', {
      id: MOCK_DEMO_IDS.playerPublicRoll3,
      visibility: 'public',
      character: null,
      campaignId: MOCK_DEMO_IDS.gameMasterCampaign,
      seed: 3,
    }),
    createdAt: '2026-12-02T15:51:00Z',
  },
  {
    ...createMockRollResult('1d8+2', {
      id: MOCK_DEMO_IDS.playerPublicRoll4,
      visibility: 'public',
      character: { id: MOCK_DEMO_CHARACTER.id, name: MOCK_DEMO_CHARACTER.name },
      campaignId: MOCK_DEMO_IDS.gameMasterCampaign,
      seed: 4,
    }),
    createdAt: '2026-12-02T15:46:00Z',
  },
  {
    ...createMockRollResult('1d20+1', {
      id: MOCK_DEMO_IDS.playerPublicRoll5,
      visibility: 'public',
      character: null,
      campaignId: MOCK_DEMO_IDS.gameMasterCampaign,
      seed: 5,
    }),
    createdAt: '2026-12-02T15:40:00Z',
  },
];

export function createMockPlayerRollRepository(state?: MockTableState): PlayerRollRepository {
  return {
    async listLatestPublicRolls(campaignId) {
      if (state !== undefined) {
        const table = state.tables.get(campaignId);
        if (table === undefined) {
          throw mockApiError(
            404,
            'The requested campaign was not found.',
            `/campaigns/${campaignId}/rolls`,
          );
        }
        return clone(
          table.rolls
            .filter(({ visibility }) => visibility === 'public')
            .slice(0, PLAYER_DISPLAY_ROLL_LIMIT),
        );
      }
      return clone(
        DEMO_PUBLIC_ROLLS.filter(
          (roll) => roll.campaignId === campaignId && roll.visibility === 'public',
        ).slice(0, PLAYER_DISPLAY_ROLL_LIMIT),
      );
    },
  };
}
