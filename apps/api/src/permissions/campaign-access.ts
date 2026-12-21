import type { Request } from 'express';
import type { AuthenticatedSession } from '../auth/session.service.js';
import type { CampaignRole } from '../campaigns/campaign-role.js';

export const CAMPAIGN_ACCESS = 'lanterne:campaignAccess';

export type AllowedRoles = readonly [CampaignRole, ...CampaignRole[]];

export interface CampaignMembership {
  readonly campaignId: string;
  readonly role: CampaignRole;
}

export interface CampaignRequest extends Request {
  authSession?: AuthenticatedSession;
  campaignMembership?: CampaignMembership;
}
