import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CampaignMember } from '../campaigns/campaign-member.entity.js';
import { MembershipStore, TypeOrmMembershipStore } from '../campaigns/membership.store.js';
import { CampaignAccessGuard } from './campaign-access.guard.js';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([CampaignMember])],
  providers: [{ provide: MembershipStore, useClass: TypeOrmMembershipStore }, CampaignAccessGuard],
  exports: [MembershipStore, CampaignAccessGuard],
})
export class PermissionsModule {}
