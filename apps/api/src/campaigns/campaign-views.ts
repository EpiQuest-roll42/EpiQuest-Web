import type { CharacterBrief } from '../characters/character-brief.js';
import type { CampaignRole } from './campaign-role.js';
import type { CampaignRecord, MemberRecord, UserPublic } from './campaign.types.js';
import { invitationUrl } from './invitation-code.js';

export interface Invitation {
  code: string;
  url: string;
  createdAt: string;
}

interface CampaignBase {
  id: string;
  name: string;
  description: string | null;
  gm: UserPublic;
  playerCount: number;
  createdAt: string;
}

export interface CampaignGmView extends CampaignBase {
  viewerRole: 'gm';
  invitation: Invitation;
}

export interface CampaignPlayerView extends CampaignBase {
  viewerRole: 'player';
  myCharacter: CharacterBrief | null;
}

export type CampaignView = CampaignGmView | CampaignPlayerView;

export interface CampaignSummary {
  id: string;
  name: string;
  myRole: CampaignRole;
  gm: UserPublic;
  playerCount: number;
  myCharacter?: CharacterBrief | null;
  updatedAt: string;
}

export interface Member {
  user: UserPublic;
  role: CampaignRole;
  character: CharacterBrief | null;
  joinedAt: string;
}

export interface InvitationPreview {
  campaignName: string;
  gm: UserPublic;
  playerCount: number;
}

function base(campaign: CampaignRecord): CampaignBase {
  return {
    id: campaign.id,
    name: campaign.name,
    description: campaign.description,
    gm: campaign.gm,
    playerCount: campaign.playerCount,
    createdAt: campaign.createdAt.toISOString(),
  };
}

export function toInvitation(campaign: CampaignRecord, webUrl: string): Invitation {
  return {
    code: campaign.invitationCode,
    url: invitationUrl(webUrl, campaign.invitationCode),
    createdAt: campaign.invitationCreatedAt.toISOString(),
  };
}

export function toGmView(campaign: CampaignRecord, webUrl: string): CampaignGmView {
  return { viewerRole: 'gm', ...base(campaign), invitation: toInvitation(campaign, webUrl) };
}

export function toPlayerView(
  campaign: CampaignRecord,
  myCharacter: CharacterBrief | null,
): CampaignPlayerView {
  return { viewerRole: 'player', ...base(campaign), myCharacter };
}

export function toSummary(
  campaign: CampaignRecord,
  role: CampaignRole,
  character: CharacterBrief | null,
): CampaignSummary {
  return {
    id: campaign.id,
    name: campaign.name,
    myRole: role,
    gm: campaign.gm,
    playerCount: campaign.playerCount,
    ...(role === 'player' ? { myCharacter: character } : {}),
    updatedAt: campaign.updatedAt.toISOString(),
  };
}

export function toMember(member: MemberRecord): Member {
  return {
    user: member.user,
    role: member.role,
    character: member.role === 'player' ? member.character : null,
    joinedAt: member.joinedAt.toISOString(),
  };
}

export function toPreview(campaign: CampaignRecord): InvitationPreview {
  return { campaignName: campaign.name, gm: campaign.gm, playerCount: campaign.playerCount };
}
