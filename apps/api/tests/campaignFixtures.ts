import { Body, Controller, Delete, Get, Post } from '@nestjs/common';
import type { CampaignMembership } from '../src/permissions/campaign-access.js';
import { CampaignAccess, CurrentMembership } from '../src/permissions/campaign-access.decorator.js';

export const FIXTURE_PATH = 'campaigns/:campaignId/permission-fixture';

@Controller(FIXTURE_PATH)
export class CampaignFixtureController {
  @CampaignAccess('gm', 'player')
  @Get()
  read(@CurrentMembership() membership: CampaignMembership): CampaignMembership {
    return membership;
  }

  @CampaignAccess('gm')
  @Delete()
  gmOnly(@CurrentMembership() membership: CampaignMembership): CampaignMembership {
    return membership;
  }

  @CampaignAccess('player')
  @Post()
  playerOnly(
    @CurrentMembership() membership: CampaignMembership,
    @Body() body: { userId?: string },
  ): CampaignMembership & { claimedUserId?: string } {
    return { ...membership, claimedUserId: body.userId };
  }
}

@CampaignAccess('gm')
@Controller('campaigns/:campaignId/gm-fixture')
export class GmFixtureController {
  @Get()
  read(@CurrentMembership() membership: CampaignMembership): CampaignMembership {
    return membership;
  }
}
