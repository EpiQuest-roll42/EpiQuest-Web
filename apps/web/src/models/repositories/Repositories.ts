import type { AuthRepository } from './AuthRepository';
import type { CampaignRepository } from './CampaignRepository';
import type { SessionRepository } from './SessionRepository';

export interface Repositories {
  auth: AuthRepository;
  campaigns: CampaignRepository;
  session: SessionRepository;
}
