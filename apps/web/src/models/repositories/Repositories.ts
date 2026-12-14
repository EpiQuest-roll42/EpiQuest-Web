import type { AuthRepository } from './AuthRepository';
import type { CampaignRepository } from './CampaignRepository';
import type { CampaignSessionRepository } from './CampaignSessionRepository';
import type { CombatRepository } from './CombatRepository';
import type { DiceRepository } from './DiceRepository';
import type { DocumentRepository } from './DocumentRepository';
import type { DisplaySessionRepository } from './DisplaySessionRepository';
import type { EncounterRepository } from './EncounterRepository';
import type { HttpCharacterRepository } from './httpCharacterRepository';
import type { EditorMapRepository } from './httpMapRepository';
import type { HttpSrdRepository } from './httpSrdRepository';
import type { JournalRepository } from './JournalRepository';
import type { PlayerSceneRepository } from './PlayerSceneRepository';
import type { PlayerRollRepository } from './PlayerRollRepository';
import type {
  GmNoteRepository,
  LocationRepository,
  NpcRepository,
  QuestRepository,
} from './PreparationRepository';
import type { SceneRepository } from './SceneRepository';
import type { SessionRepository } from './SessionRepository';
import type { UserRepository } from './UserRepository';

export interface Repositories {
  auth: AuthRepository;
  campaigns: CampaignRepository;
  campaignSessions: CampaignSessionRepository;
  characters: HttpCharacterRepository;
  combats: CombatRepository;
  dice: DiceRepository;
  displaySessions: DisplaySessionRepository;
  documents: DocumentRepository;
  encounters: EncounterRepository;
  journal: JournalRepository;
  locations: LocationRepository;
  maps: EditorMapRepository;
  notes: GmNoteRepository;
  npcs: NpcRepository;
  playerScenes: PlayerSceneRepository;
  playerRolls: PlayerRollRepository;
  quests: QuestRepository;
  scenes: SceneRepository;
  session: SessionRepository;
  srd: HttpSrdRepository;
  users: UserRepository;
}
