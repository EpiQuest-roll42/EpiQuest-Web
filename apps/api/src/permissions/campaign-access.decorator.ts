import {
  applyDecorators,
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import type { CampaignRole } from '../campaigns/campaign-role.js';
import {
  type AllowedRoles,
  CAMPAIGN_ACCESS,
  type CampaignMembership,
  type CampaignRequest,
} from './campaign-access.js';
import { CampaignAccessGuard } from './campaign-access.guard.js';

export const CampaignAccess = (
  ...roles: [CampaignRole, ...CampaignRole[]]
): MethodDecorator & ClassDecorator =>
  applyDecorators(
    SetMetadata(CAMPAIGN_ACCESS, roles satisfies AllowedRoles),
    UseGuards(CampaignAccessGuard),
  );

export const CurrentMembership = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CampaignMembership => {
    const membership = context.switchToHttp().getRequest<CampaignRequest>().campaignMembership;
    if (membership === undefined) {
      throw new Error('@CurrentMembership() needs @CampaignAccess() on the route.');
    }
    return membership;
  },
);
