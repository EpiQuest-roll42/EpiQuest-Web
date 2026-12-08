import type { DisplaySessionCreated, ParameterCampaignId } from '../api/schema';

export interface DisplaySessionRepository {
  create(campaignId: ParameterCampaignId): Promise<DisplaySessionCreated>;
}
