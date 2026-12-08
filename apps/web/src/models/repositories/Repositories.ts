import type { AuthRepository } from './AuthRepository';
import type { CampaignRepository } from './CampaignRepository';
import type { DisplaySessionRepository } from './DisplaySessionRepository';
import type { PlayerSceneRepository } from './PlayerSceneRepository';
import type { PlayerRollRepository } from './PlayerRollRepository';
import type { SessionRepository } from './SessionRepository';
import type { UserRepository } from './UserRepository';

export interface Repositories {
  auth: AuthRepository;
  campaigns: CampaignRepository;
  displaySessions: DisplaySessionRepository;
  playerScenes: PlayerSceneRepository;
  playerRolls: PlayerRollRepository;
  session: SessionRepository;
  users: UserRepository;
}
