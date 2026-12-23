import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity.js';
import type { CharacterStatus, RuleRef } from './character-brief.js';

@Entity({ name: 'characters' })
@Check('characters_status_check', `"status" IN ('draft', 'active')`)
@Check('characters_level_check', `"level" BETWEEN 1 AND 5`)
export class Character {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'characters_pkey' })
  id!: string;

  @Index('characters_owner_id_idx')
  @Column({ name: 'owner_id', type: 'uuid' })
  ownerId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id', foreignKeyConstraintName: 'characters_owner_id_fkey' })
  owner?: User;

  @Column({ type: 'varchar', length: 60 })
  name!: string;

  @Column({ type: 'varchar', length: 10, default: 'draft' })
  status!: CharacterStatus;

  @Column({ type: 'smallint', default: 1 })
  level!: number;

  @Column({ type: 'jsonb', nullable: true })
  species!: RuleRef | null;

  @Column({ name: 'class', type: 'jsonb', nullable: true })
  characterClass!: RuleRef | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
