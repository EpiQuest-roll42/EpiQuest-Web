import { Controller, Get, HttpCode, HttpStatus, Post, Put } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentSession } from '../auth/current-session.decorator.js';
import type { AuthenticatedSession } from '../auth/session.service.js';
import { ContractBody, ContractQuery, trimFields } from '../common/contract-body.js';
import { type Page, readPageRequest } from '../common/pagination.js';
import type { CampaignMembership } from '../permissions/campaign-access.js';
import { CampaignAccess, CurrentMembership } from '../permissions/campaign-access.decorator.js';
import type {
  CampaignGmView,
  CampaignPlayerView,
  CampaignSummary,
  CampaignView,
  Invitation,
  InvitationPreview,
  Member,
} from './campaign-views.js';
import type {
  CreateCampaignInput,
  InvitationCodeInput,
  JoinCampaignInput,
  ListCampaignsQuery,
  PageQuery,
  SetCharacterInput,
} from './campaign.types.js';
import { CampaignsService } from './campaigns.service.js';
import { CAMPAIGN_CREATION_RATE_LIMIT, INVITATION_RATE_LIMIT } from './campaign-limits.js';

const ThrottleInvitations = () =>
  Throttle({
    default: {
      ...INVITATION_RATE_LIMIT,
      generateKey: (_context, tracker) => `invitation:${tracker}`,
    },
  });

@Controller()
export class CampaignsController {
  constructor(private readonly campaigns: CampaignsService) {}

  @Get('campaigns')
  listMyCampaigns(
    @CurrentSession() session: AuthenticatedSession,
    @ContractQuery('listMyCampaigns') query: ListCampaignsQuery,
  ): Promise<Page<CampaignSummary>> {
    return this.campaigns.listMine(session.user.id, query.role, readPageRequest(query));
  }

  @Throttle({ default: CAMPAIGN_CREATION_RATE_LIMIT })
  @Post('campaigns')
  createCampaign(
    @CurrentSession() session: AuthenticatedSession,
    @ContractBody('CreateCampaignInput', trimFields('name')) input: CreateCampaignInput,
  ): Promise<CampaignGmView> {
    return this.campaigns.create(session.user.id, input);
  }

  @ThrottleInvitations()
  @Post('invitations/lookup')
  @HttpCode(HttpStatus.OK)
  lookupInvitation(
    @ContractBody('LookupInvitationInput') input: InvitationCodeInput,
  ): Promise<InvitationPreview> {
    return this.campaigns.lookupInvitation(input.code);
  }

  @ThrottleInvitations()
  @Post('campaigns/join')
  @HttpCode(HttpStatus.OK)
  joinCampaign(
    @CurrentSession() session: AuthenticatedSession,
    @ContractBody('JoinCampaignInput') input: JoinCampaignInput,
  ): Promise<CampaignPlayerView> {
    return this.campaigns.join(session.user.id, input);
  }

  @CampaignAccess('gm', 'player')
  @Get('campaigns/:campaignId')
  getCampaign(
    @CurrentSession() session: AuthenticatedSession,
    @CurrentMembership() membership: CampaignMembership,
  ): Promise<CampaignView> {
    return this.campaigns.get(session.user.id, membership);
  }

  @CampaignAccess('gm')
  @Get('campaigns/:campaignId/invitation')
  getInvitation(@CurrentMembership() membership: CampaignMembership): Promise<Invitation> {
    return this.campaigns.getInvitation(membership.campaignId);
  }

  @CampaignAccess('gm', 'player')
  @Get('campaigns/:campaignId/members')
  listMembers(
    @CurrentMembership() membership: CampaignMembership,
    @ContractQuery('listMembers') query: PageQuery,
  ): Promise<Page<Member>> {
    return this.campaigns.listMembers(membership.campaignId, readPageRequest(query));
  }

  @CampaignAccess('player')
  @Put('campaigns/:campaignId/members/me/character')
  setMyCharacter(
    @CurrentSession() session: AuthenticatedSession,
    @CurrentMembership() membership: CampaignMembership,
    @ContractBody('SetCharacterInput') input: SetCharacterInput,
  ): Promise<Member> {
    return this.campaigns.setMyCharacter(session.user.id, membership.campaignId, input.characterId);
  }
}
