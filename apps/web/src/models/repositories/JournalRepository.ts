import type {
  JournalView,
  ParameterCampaignId,
  ParameterCursor,
  ParameterLimit,
  ParameterSessionFilter,
  ParameterSessionIdFilter,
} from '../api/schema';

export interface JournalRepository {
  listJournal(
    campaignId: ParameterCampaignId,
    params?: {
      sessionId?: ParameterSessionIdFilter;
      session?: ParameterSessionFilter;
      cursor?: ParameterCursor;
      limit?: ParameterLimit;
    },
  ): Promise<JournalView>;
}
