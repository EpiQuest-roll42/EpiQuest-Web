import type {
  CampaignGmView,
  CampaignPlayerView,
  CampaignRole,
  CampaignSummaryPage,
  CampaignView,
  CreateCampaignInput,
  InvitationCodeInput,
  InvitationPreview,
  JoinCampaignInput,
  ParameterCampaignId,
  ParameterCursor,
  ParameterLimit,
} from '../api/schema';

export interface CampaignRepository {
  list(params?: {
    role?: CampaignRole;
    cursor?: ParameterCursor;
    limit?: ParameterLimit;
  }): Promise<CampaignSummaryPage>;
  get(campaignId: ParameterCampaignId): Promise<CampaignView>;
  create(input: CreateCampaignInput): Promise<CampaignGmView>;
  lookupInvitation(code: InvitationCodeInput): Promise<InvitationPreview>;
  join(input: JoinCampaignInput): Promise<CampaignPlayerView>;
}
