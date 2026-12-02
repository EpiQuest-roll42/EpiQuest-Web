import type { ParameterCampaignId, RollResult } from '../api/schema';

export interface PlayerRollRepository {
  listLatestPublicRolls(
    campaignId: ParameterCampaignId,
    displayToken: string,
  ): Promise<RollResult[]>;
}
