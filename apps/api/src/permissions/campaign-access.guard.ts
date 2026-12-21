import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MembershipStore } from '../campaigns/membership.store.js';
import { type AllowedRoles, CAMPAIGN_ACCESS, type CampaignRequest } from './campaign-access.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const CAMPAIGN_NOT_FOUND_DETAIL = 'Campaign not found.';
export const ROLE_REQUIRED_DETAIL = 'Your role in this campaign does not allow this action.';

@Injectable()
export class CampaignAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly memberships: MembershipStore,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const allowedRoles = this.reflector.getAllAndOverride<AllowedRoles | undefined>(
      CAMPAIGN_ACCESS,
      [context.getHandler(), context.getClass()],
    );
    if (allowedRoles === undefined) {
      throw new Error('CampaignAccessGuard is used without @CampaignAccess().');
    }

    const request = context.switchToHttp().getRequest<CampaignRequest>();
    const user = request.authSession?.user;
    if (user === undefined) {
      throw new UnauthorizedException('Authentication is required.');
    }

    const campaignId = request.params.campaignId;
    if (typeof campaignId !== 'string' || !UUID.test(campaignId)) {
      throw new NotFoundException(CAMPAIGN_NOT_FOUND_DETAIL);
    }
    const role = await this.memberships.findRole(campaignId.toLowerCase(), user.id);
    if (role === null) {
      throw new NotFoundException(CAMPAIGN_NOT_FOUND_DETAIL);
    }
    if (!allowedRoles.includes(role)) {
      throw new ForbiddenException(ROLE_REQUIRED_DETAIL);
    }

    request.campaignMembership = { campaignId: campaignId.toLowerCase(), role };
    return true;
  }
}
