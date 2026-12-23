import type { CharacterBrief } from '../characters/character-brief.js';
import type { CampaignRole } from './campaign-role.js';

export interface UserPublic {
  id: string;
  username: string;
}

export interface CampaignRecord {
  id: string;
  name: string;
  description: string | null;
  gm: UserPublic;
  playerCount: number;
  invitationCode: string;
  invitationCreatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemberRecord {
  user: UserPublic;
  role: CampaignRole;
  character: CharacterBrief | null;
  joinedAt: Date;
}

export interface MyCampaignRecord {
  campaign: CampaignRecord;
  role: CampaignRole;
  character: CharacterBrief | null;
}

export interface NewCampaign {
  name: string;
  description: string | null;
  gmId: string;
  invitationCode: string;
  now: Date;
}

export interface CreateCampaignInput {
  name: string;
  description?: string;
}

export interface InvitationCodeInput {
  code: string;
}

export interface JoinCampaignInput extends InvitationCodeInput {
  characterId?: string;
}

export interface SetCharacterInput {
  characterId: string;
}

export interface ListCampaignsQuery {
  role?: CampaignRole;
  cursor?: string;
  limit?: number;
}

export interface PageQuery {
  cursor?: string;
  limit?: number;
}
