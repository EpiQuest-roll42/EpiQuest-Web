import type {
  CampaignGmView,
  CampaignPlayerView,
  CampaignRole,
  CampaignSummaryPage,
  CampaignView,
  CreateCampaignInput,
  Id,
  Invitation,
  InvitationCodeInput,
  InvitationPreview,
  JoinCampaignInput,
  Member,
  MemberPage,
  ParameterCampaignId,
  ParameterCursor,
  ParameterLimit,
  SetCharacterInput,
  UpdateCampaignInput,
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
  update(campaignId: ParameterCampaignId, input: UpdateCampaignInput): Promise<CampaignGmView>;
  remove(campaignId: ParameterCampaignId): Promise<void>;
  getInvitation(campaignId: ParameterCampaignId): Promise<Invitation>;
  listMembers(
    campaignId: ParameterCampaignId,
    params?: { cursor?: ParameterCursor; limit?: ParameterLimit },
  ): Promise<MemberPage>;
  setMyCharacter(campaignId: ParameterCampaignId, input: SetCharacterInput): Promise<Member>;
  removeMember(campaignId: ParameterCampaignId, userId: Id): Promise<void>;
  leave(campaignId: ParameterCampaignId): Promise<void>;
}
