import type { CharacterBrief, CurrentUser, Id, UserPublic } from '../api/schema';

export const MOCK_DEMO_IDS = {
  user: '00000000-0000-4000-8000-000000000001',
  otherGameMaster: '00000000-0000-4000-8000-000000000099',
  gameMasterCampaign: '00000000-0000-4000-8000-000000000011',
  playerCampaign: '00000000-0000-4000-8000-000000000012',
  character: '00000000-0000-4000-8000-000000000021',
  map: '00000000-0000-4000-8000-000000000031',
  characterToken: '00000000-0000-4000-8000-000000000032',
  creatureToken: '00000000-0000-4000-8000-000000000033',
  door: '00000000-0000-4000-8000-000000000034',
  wall: '00000000-0000-4000-8000-000000000035',
  area: '00000000-0000-4000-8000-000000000036',
  decor: '00000000-0000-4000-8000-000000000037',
  template: '00000000-0000-4000-8000-000000000038',
  characterRoll: '00000000-0000-4000-8000-000000000041',
  campaignRoll: '00000000-0000-4000-8000-000000000042',
} satisfies Record<string, Id>;

export const MOCK_DEMO_CAMPAIGN_NAMES = {
  gameMaster: 'La Mine perdue',
  player: 'Les Brumes du Nord',
} as const;

export const MOCK_DEMO_CREATED_AT = '2026-11-02T18:15:00Z';
export const MOCK_DEMO_UPDATED_AT = '2026-11-03T10:00:00Z';

export const MOCK_DEMO_USER: CurrentUser = {
  id: MOCK_DEMO_IDS.user,
  username: 'RolePlayMaster',
  email: 'roleplaymaster@example.test',
  createdAt: MOCK_DEMO_CREATED_AT,
};

export const MOCK_DEMO_OTHER_GAME_MASTER: UserPublic = {
  id: MOCK_DEMO_IDS.otherGameMaster,
  username: 'GardienneDesBrumes',
};

export const MOCK_DEMO_CHARACTER: CharacterBrief = {
  id: MOCK_DEMO_IDS.character,
  name: 'Mira',
  status: 'active',
  level: 1,
  species: { id: 'mock-human', name: 'Voyageur' },
  class: { id: 'mock-guardian', name: 'Gardien' },
};
