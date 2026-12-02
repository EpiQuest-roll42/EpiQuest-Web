import type { ParameterCampaignId, RollResult } from '../api/schema';

export const PLAYER_DISPLAY_ROLL_LIMIT = 5;

export interface PlayerRollRepository {
  listLatestPublicRolls(
    campaignId: ParameterCampaignId,
    displayToken: string,
  ): Promise<RollResult[]>;
}
