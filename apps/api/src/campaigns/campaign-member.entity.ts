import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Character } from '../characters/character.entity.js';
import { User } from '../users/user.entity.js';
import { Campaign } from './campaign.entity.js';
import type { CampaignRole } from './campaign-role.js';

@Entity({ name: 'campaign_members' })
@Check('campaign_members_role_check', `"role" IN ('gm', 'player')`)
@Index('campaign_members_one_gm_key', ['campaignId'], { unique: true, where: `"role" = 'gm'` })
@Index('campaign_members_character_id_key', ['characterId'], {
  unique: true,
  where: `"character_id" IS NOT NULL`,
})
export class CampaignMember {
  @PrimaryColumn({
    name: 'campaign_id',
    type: 'uuid',
    primaryKeyConstraintName: 'campaign_members_pkey',
  })
  campaignId!: string;

  @Index('campaign_members_user_id_idx')
  @PrimaryColumn({
    name: 'user_id',
    type: 'uuid',
    primaryKeyConstraintName: 'campaign_members_pkey',
  })
  userId!: string;

  @ManyToOne(() => Campaign, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'campaign_id',
    foreignKeyConstraintName: 'campaign_members_campaign_id_fkey',
  })
  campaign?: Campaign;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'campaign_members_user_id_fkey' })
  user?: User;

  @Column({ type: 'varchar', length: 10 })
  role!: CampaignRole;

  @Column({ name: 'character_id', type: 'uuid', nullable: true })
  characterId!: string | null;

  @ManyToOne(() => Character, { onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'character_id',
    foreignKeyConstraintName: 'campaign_members_character_id_fkey',
  })
  character?: Character | null;

  @CreateDateColumn({ name: 'joined_at', type: 'timestamptz' })
  joinedAt!: Date;
}
