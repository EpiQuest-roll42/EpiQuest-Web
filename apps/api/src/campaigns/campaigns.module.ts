import { Module } from '@nestjs/common';
import { CharactersModule } from '../characters/characters.module.js';
import { CampaignStore, TypeOrmCampaignStore } from './campaign.store.js';
import { CampaignsController } from './campaigns.controller.js';
import { CampaignsService } from './campaigns.service.js';

@Module({
  imports: [CharactersModule],
  controllers: [CampaignsController],
  providers: [CampaignsService, { provide: CampaignStore, useClass: TypeOrmCampaignStore }],
})
export class CampaignsModule {}
