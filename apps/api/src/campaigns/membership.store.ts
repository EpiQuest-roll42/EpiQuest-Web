import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { CampaignMember } from './campaign-member.entity.js';
import type { CampaignRole } from './campaign-role.js';

export abstract class MembershipStore {
  abstract findRole(campaignId: string, userId: string): Promise<CampaignRole | null>;
}

@Injectable()
export class TypeOrmMembershipStore extends MembershipStore {
  constructor(
    @InjectRepository(CampaignMember) private readonly members: Repository<CampaignMember>,
  ) {
    super();
  }

  async findRole(campaignId: string, userId: string): Promise<CampaignRole | null> {
    const member = await this.members.findOne({
      select: { role: true },
      where: { campaignId, userId },
    });
    return member?.role ?? null;
  }
}
