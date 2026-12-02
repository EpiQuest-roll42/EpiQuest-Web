import type { CampaignRepository } from './CampaignRepository';
import type { DisplaySessionRepository } from './DisplaySessionRepository';
import type { SessionRepository } from './SessionRepository';

export interface Repositories {
  campaigns: CampaignRepository;
  displaySessions: DisplaySessionRepository;
  session: SessionRepository;
}
