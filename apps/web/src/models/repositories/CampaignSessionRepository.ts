import type {
  ParameterCampaignId,
  ParameterCursor,
  ParameterLimit,
  Session,
  SessionPage,
} from '../api/schema';

export interface CampaignSessionRepository {
  listSessions(
    campaignId: ParameterCampaignId,
    params?: { cursor?: ParameterCursor; limit?: ParameterLimit },
  ): Promise<SessionPage>;
  startSession(campaignId: ParameterCampaignId): Promise<Session>;
  endSession(campaignId: ParameterCampaignId): Promise<Session>;
}
