import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { CharacterBrief } from '../characters/character-brief.js';
import { CharacterStore } from '../characters/character.store.js';
import { Clock } from '../common/clock.js';
import { type Page, type PageRequest, toPage } from '../common/pagination.js';
import { conflictProblem } from '../common/problem.js';
import { WEB_URL } from '../config/config.module.js';
import type { CampaignMembership } from '../permissions/campaign-access.js';
import {
  type CampaignGmView,
  type CampaignPlayerView,
  type CampaignSummary,
  type CampaignView,
  type Invitation,
  type InvitationPreview,
  type Member,
  toGmView,
  toInvitation,
  toMember,
  toPlayerView,
  toPreview,
  toSummary,
} from './campaign-views.js';
import type { CampaignRole } from './campaign-role.js';
import {
  AlreadyMemberError,
  CampaignStore,
  CharacterAlreadyInCampaignError,
  InvitationCodeTakenError,
} from './campaign.store.js';
import type { CampaignRecord, CreateCampaignInput, JoinCampaignInput } from './campaign.types.js';
import { generateInvitationCode, normalizeInvitationCode } from './invitation-code.js';

const INVITATION_CODE_ATTEMPTS = 5;

export const UNKNOWN_INVITATION_DETAIL = 'The invitation code is unknown.';
export const CHARACTER_NOT_FOUND_DETAIL = 'The requested character was not found.';

function alreadyMember() {
  return conflictProblem(
    [{ field: 'code', code: 'already_member' }],
    'The user is already a member of this campaign.',
  );
}

function characterAlreadyInCampaign() {
  return conflictProblem(
    [{ field: 'characterId', code: 'character_already_in_campaign' }],
    'The character is already in a campaign.',
  );
}

@Injectable()
export class CampaignsService {
  constructor(
    private readonly campaigns: CampaignStore,
    private readonly characters: CharacterStore,
    private readonly clock: Clock,
    @Inject(WEB_URL) private readonly webUrl: string,
  ) {}

  async create(gmId: string, input: CreateCampaignInput): Promise<CampaignGmView> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        const campaign = await this.campaigns.create({
          name: input.name,
          description: input.description ?? null,
          gmId,
          invitationCode: generateInvitationCode(),
          now: this.clock.now(),
        });
        return toGmView(campaign, this.webUrl);
      } catch (error) {
        if (!(error instanceof InvitationCodeTakenError) || attempt >= INVITATION_CODE_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  async listMine(
    userId: string,
    role: CampaignRole | undefined,
    page: PageRequest,
  ): Promise<Page<CampaignSummary>> {
    const rows = await this.campaigns.listForUser(userId, role, page);
    const result = toPage(rows, page);
    return {
      items: result.items.map((row) => toSummary(row.campaign, row.role, row.character)),
      nextCursor: result.nextCursor,
    };
  }

  async get(userId: string, membership: CampaignMembership): Promise<CampaignView> {
    const campaign = await this.findCampaign(membership.campaignId);
    if (membership.role === 'gm') {
      return toGmView(campaign, this.webUrl);
    }
    const member = await this.campaigns.findMember(membership.campaignId, userId);
    return toPlayerView(campaign, member?.character ?? null);
  }

  async getInvitation(campaignId: string): Promise<Invitation> {
    return toInvitation(await this.findCampaign(campaignId), this.webUrl);
  }

  async listMembers(campaignId: string, page: PageRequest): Promise<Page<Member>> {
    const rows = await this.campaigns.listMembers(campaignId, page);
    const result = toPage(rows, page);
    return { items: result.items.map(toMember), nextCursor: result.nextCursor };
  }

  async lookupInvitation(code: string): Promise<InvitationPreview> {
    return toPreview(await this.findInvitedCampaign(code));
  }

  async join(userId: string, input: JoinCampaignInput): Promise<CampaignPlayerView> {
    const campaign = await this.findInvitedCampaign(input.code);
    if ((await this.campaigns.findMember(campaign.id, userId)) !== null) {
      throw alreadyMember();
    }
    const character =
      input.characterId === undefined
        ? null
        : await this.availableCharacter(userId, input.characterId, campaign.id);
    try {
      await this.campaigns.addPlayer({
        campaignId: campaign.id,
        userId,
        characterId: character?.id ?? null,
        now: this.clock.now(),
      });
    } catch (error) {
      throw this.translate(error);
    }
    return toPlayerView(await this.findCampaign(campaign.id), character);
  }

  async setMyCharacter(userId: string, campaignId: string, characterId: string): Promise<Member> {
    await this.availableCharacter(userId, characterId, campaignId);
    try {
      await this.campaigns.setCharacter(campaignId, userId, characterId, this.clock.now());
    } catch (error) {
      throw this.translate(error);
    }
    const member = await this.campaigns.findMember(campaignId, userId);
    if (member === null) {
      throw new NotFoundException('Campaign not found.');
    }
    return toMember(member);
  }

  private async availableCharacter(
    userId: string,
    characterId: string,
    campaignId: string,
  ): Promise<CharacterBrief> {
    const character = await this.characters.findOwnedBrief(characterId, userId);
    if (character === null) {
      throw new NotFoundException(CHARACTER_NOT_FOUND_DETAIL);
    }
    const engagedIn = await this.campaigns.findCharacterCampaign(characterId);
    if (engagedIn !== null && engagedIn !== campaignId) {
      throw characterAlreadyInCampaign();
    }
    return character;
  }

  private async findCampaign(campaignId: string): Promise<CampaignRecord> {
    const campaign = await this.campaigns.findById(campaignId);
    if (campaign === null) {
      throw new NotFoundException('Campaign not found.');
    }
    return campaign;
  }

  private async findInvitedCampaign(code: string): Promise<CampaignRecord> {
    const campaign = await this.campaigns.findByInvitationCode(normalizeInvitationCode(code));
    if (campaign === null) {
      throw new NotFoundException(UNKNOWN_INVITATION_DETAIL);
    }
    return campaign;
  }

  private translate(error: unknown): unknown {
    if (error instanceof AlreadyMemberError) {
      return alreadyMember();
    }
    if (error instanceof CharacterAlreadyInCampaignError) {
      return characterAlreadyInCampaign();
    }
    return error;
  }
}
