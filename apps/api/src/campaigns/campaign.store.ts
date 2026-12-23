import { Injectable } from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import type { CharacterBrief } from '../characters/character-brief.js';
import type { PageRequest } from '../common/pagination.js';
import type { CampaignRole } from './campaign-role.js';
import type {
  CampaignRecord,
  MemberRecord,
  MyCampaignRecord,
  NewCampaign,
} from './campaign.types.js';

export class InvitationCodeTakenError extends Error {
  override readonly name = 'InvitationCodeTakenError';
}

export class AlreadyMemberError extends Error {
  override readonly name = 'AlreadyMemberError';
}

export class CharacterAlreadyInCampaignError extends Error {
  override readonly name = 'CharacterAlreadyInCampaignError';
}

export interface NewPlayer {
  campaignId: string;
  userId: string;
  characterId: string | null;
  now: Date;
}

export abstract class CampaignStore {
  abstract create(campaign: NewCampaign): Promise<CampaignRecord>;
  abstract findById(id: string): Promise<CampaignRecord | null>;
  abstract findByInvitationCode(code: string): Promise<CampaignRecord | null>;
  abstract listForUser(
    userId: string,
    role: CampaignRole | undefined,
    page: PageRequest,
  ): Promise<MyCampaignRecord[]>;
  abstract findMember(campaignId: string, userId: string): Promise<MemberRecord | null>;
  abstract listMembers(campaignId: string, page: PageRequest): Promise<MemberRecord[]>;
  abstract findCharacterCampaign(characterId: string): Promise<string | null>;
  abstract addPlayer(player: NewPlayer): Promise<void>;
  abstract setCharacter(
    campaignId: string,
    userId: string,
    characterId: string,
    now: Date,
  ): Promise<void>;
}

const UNIQUE_VIOLATION = '23505';

function violatedConstraint(error: unknown): string | undefined {
  if (!(error instanceof QueryFailedError)) {
    return undefined;
  }
  const driverError = error.driverError as { code?: string; constraint?: string };
  return driverError.code === UNIQUE_VIOLATION ? driverError.constraint : undefined;
}

function translateUniqueViolation(error: unknown): unknown {
  switch (violatedConstraint(error)) {
    case 'campaigns_invitation_code_key':
      return new InvitationCodeTakenError();
    case 'campaign_members_pkey':
      return new AlreadyMemberError();
    case 'campaign_members_character_id_key':
      return new CharacterAlreadyInCampaignError();
    default:
      return error;
  }
}

const CAMPAIGN_COLUMNS = `
  c.id, c.name, c.description, c.invitation_code, c.invitation_created_at,
  c.created_at, c.updated_at, gm.id AS gm_id, gm.username AS gm_username,
  (SELECT count(*)::int FROM campaign_members p
    WHERE p.campaign_id = c.id AND p.role = 'player') AS player_count`;

const CAMPAIGN_JOINS = `
  JOIN campaign_members g ON g.campaign_id = c.id AND g.role = 'gm'
  JOIN users gm ON gm.id = g.user_id`;

const CHARACTER_COLUMNS = `
  ch.id AS character_id, ch.name AS character_name, ch.status AS character_status,
  ch.level AS character_level, ch.species AS character_species, ch.class AS character_class`;

interface CampaignRow {
  id: string;
  name: string;
  description: string | null;
  invitation_code: string;
  invitation_created_at: Date;
  created_at: Date;
  updated_at: Date;
  gm_id: string;
  gm_username: string;
  player_count: number;
}

interface CharacterRow {
  character_id: string | null;
  character_name: string;
  character_status: CharacterBrief['status'];
  character_level: number;
  character_species: CharacterBrief['species'];
  character_class: CharacterBrief['class'];
}

interface MemberRow extends CharacterRow {
  user_id: string;
  username: string;
  role: CampaignRole;
  joined_at: Date;
}

function toCampaign(row: CampaignRow): CampaignRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    gm: { id: row.gm_id, username: row.gm_username },
    playerCount: row.player_count,
    invitationCode: row.invitation_code,
    invitationCreatedAt: row.invitation_created_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toCharacter(row: CharacterRow): CharacterBrief | null {
  if (row.character_id === null) {
    return null;
  }
  return {
    id: row.character_id,
    name: row.character_name,
    status: row.character_status,
    level: row.character_level,
    species: row.character_species,
    class: row.character_class,
  };
}

function toMember(row: MemberRow): MemberRecord {
  return {
    user: { id: row.user_id, username: row.username },
    role: row.role,
    character: toCharacter(row),
    joinedAt: row.joined_at,
  };
}

const MEMBER_QUERY = `
  SELECT m.user_id, u.username, m.role, m.joined_at, ${CHARACTER_COLUMNS}
  FROM campaign_members m
  JOIN users u ON u.id = m.user_id
  LEFT JOIN characters ch ON ch.id = m.character_id`;

@Injectable()
export class TypeOrmCampaignStore extends CampaignStore {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async create(campaign: NewCampaign): Promise<CampaignRecord> {
    try {
      const id = await this.dataSource.transaction(async (manager) => {
        const [created] = (await manager.query(
          `INSERT INTO campaigns
            (name, description, invitation_code, invitation_created_at, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $4, $4) RETURNING id`,
          [campaign.name, campaign.description, campaign.invitationCode, campaign.now],
        )) as { id: string }[];
        if (created === undefined) {
          throw new Error('The campaign was not created.');
        }
        await manager.query(
          `INSERT INTO campaign_members (campaign_id, user_id, role, joined_at)
          VALUES ($1, $2, 'gm', $3)`,
          [created.id, campaign.gmId, campaign.now],
        );
        return created.id;
      });
      const record = await this.findById(id);
      if (record === null) {
        throw new Error('The created campaign cannot be read.');
      }
      return record;
    } catch (error) {
      throw translateUniqueViolation(error);
    }
  }

  async findById(id: string): Promise<CampaignRecord | null> {
    const rows = (await this.dataSource.query(
      `SELECT ${CAMPAIGN_COLUMNS} FROM campaigns c ${CAMPAIGN_JOINS} WHERE c.id = $1`,
      [id],
    )) as CampaignRow[];
    return rows[0] === undefined ? null : toCampaign(rows[0]);
  }

  async findByInvitationCode(code: string): Promise<CampaignRecord | null> {
    const rows = (await this.dataSource.query(
      `SELECT ${CAMPAIGN_COLUMNS} FROM campaigns c ${CAMPAIGN_JOINS} WHERE c.invitation_code = $1`,
      [code],
    )) as CampaignRow[];
    return rows[0] === undefined ? null : toCampaign(rows[0]);
  }

  async listForUser(
    userId: string,
    role: CampaignRole | undefined,
    page: PageRequest,
  ): Promise<MyCampaignRecord[]> {
    const rows = (await this.dataSource.query(
      `SELECT ${CAMPAIGN_COLUMNS}, m.role AS my_role, ${CHARACTER_COLUMNS}
      FROM campaign_members m
      JOIN campaigns c ON c.id = m.campaign_id
      ${CAMPAIGN_JOINS}
      LEFT JOIN characters ch ON ch.id = m.character_id
      WHERE m.user_id = $1 AND ($2::varchar IS NULL OR m.role = $2)
      ORDER BY c.updated_at DESC, c.id
      OFFSET $3 LIMIT $4`,
      [userId, role ?? null, page.offset, page.limit + 1],
    )) as (CampaignRow & CharacterRow & { my_role: CampaignRole })[];
    return rows.map((row) => ({
      campaign: toCampaign(row),
      role: row.my_role,
      character: toCharacter(row),
    }));
  }

  async findMember(campaignId: string, userId: string): Promise<MemberRecord | null> {
    const rows = (await this.dataSource.query(
      `${MEMBER_QUERY} WHERE m.campaign_id = $1 AND m.user_id = $2`,
      [campaignId, userId],
    )) as MemberRow[];
    return rows[0] === undefined ? null : toMember(rows[0]);
  }

  async listMembers(campaignId: string, page: PageRequest): Promise<MemberRecord[]> {
    const rows = (await this.dataSource.query(
      `${MEMBER_QUERY} WHERE m.campaign_id = $1
      ORDER BY m.role, m.joined_at, m.user_id
      OFFSET $2 LIMIT $3`,
      [campaignId, page.offset, page.limit + 1],
    )) as MemberRow[];
    return rows.map(toMember);
  }

  async findCharacterCampaign(characterId: string): Promise<string | null> {
    const rows = (await this.dataSource.query(
      `SELECT campaign_id FROM campaign_members WHERE character_id = $1`,
      [characterId],
    )) as { campaign_id: string }[];
    return rows[0]?.campaign_id ?? null;
  }

  async addPlayer(player: NewPlayer): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.query(
          `INSERT INTO campaign_members (campaign_id, user_id, role, character_id, joined_at)
          VALUES ($1, $2, 'player', $3, $4)`,
          [player.campaignId, player.userId, player.characterId, player.now],
        );
        await manager.query(`UPDATE campaigns SET updated_at = $2 WHERE id = $1`, [
          player.campaignId,
          player.now,
        ]);
      });
    } catch (error) {
      throw translateUniqueViolation(error);
    }
  }

  async setCharacter(
    campaignId: string,
    userId: string,
    characterId: string,
    now: Date,
  ): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.query(
          `UPDATE campaign_members SET character_id = $3 WHERE campaign_id = $1 AND user_id = $2`,
          [campaignId, userId, characterId],
        );
        await manager.query(`UPDATE campaigns SET updated_at = $2 WHERE id = $1`, [
          campaignId,
          now,
        ]);
      });
    } catch (error) {
      throw translateUniqueViolation(error);
    }
  }
}
