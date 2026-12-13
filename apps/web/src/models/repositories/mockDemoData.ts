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
  playerPublicRoll1: '00000000-0000-4000-8000-000000000061',
  playerPublicRoll2: '00000000-0000-4000-8000-000000000062',
  playerPublicRoll3: '00000000-0000-4000-8000-000000000063',
  playerPublicRoll4: '00000000-0000-4000-8000-000000000064',
  playerPublicRoll5: '00000000-0000-4000-8000-000000000065',
  soloPlayerCampaign: '00000000-0000-4000-8100-000000000001',
  longNamesPlayerCampaign: '00000000-0000-4000-8100-000000000002',
  soloCharacter: '00000000-0000-4000-8200-000000000001',
  longNameCharacter: '00000000-0000-4000-8200-000000000002',
  draftCharacter: '00000000-0000-4000-8200-000000000003',
  joinableCampaign: '00000000-0000-4000-8400-000000000001',
  arwen: '00000000-0000-4000-8500-000000000001',
  borin: '00000000-0000-4000-8500-000000000002',
  arwenPlayer: '00000000-0000-4000-8600-000000000001',
  borinPlayer: '00000000-0000-4000-8600-000000000002',
} satisfies Record<string, Id>;

export const MOCK_DEMO_CAMPAIGN_NAMES = {
  gameMaster: 'La Mine perdue',
  player: 'Les Brumes du Nord',
  soloPlayer: 'Les Sentiers de Givre',
  longNamesPlayer: "Les Cendres d'Orvalle",
  joinable: 'Le Bastion des Marées',
} as const;

export const MOCK_DEMO_JOINABLE_INVITATION_CODE = 'B4STN-M4R3S';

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
  level: 3,
  species: { id: 'mock-human', name: 'Voyageur' },
  class: { id: 'mock-guardian', name: 'Gardien' },
};

export const MOCK_DEMO_SOLO_CHARACTER: CharacterBrief = {
  ...MOCK_DEMO_CHARACTER,
  id: MOCK_DEMO_IDS.soloCharacter,
  name: 'Tobin',
  level: 1,
  species: { id: 'mock-tidekin', name: 'Enfant des marées' },
  class: { id: 'mock-weaver', name: 'Tisse-sort' },
};

export const MOCK_DEMO_LONG_NAME_CHARACTER: CharacterBrief = {
  ...MOCK_DEMO_CHARACTER,
  level: 1,
  id: MOCK_DEMO_IDS.longNameCharacter,
  name: "Aldérick Fendlebrume de la Haute-Tour d'Ivoire et des Marais",
};

export const MOCK_DEMO_DRAFT_CHARACTER = {
  id: MOCK_DEMO_IDS.draftCharacter,
  name: 'Isolde',
  level: 1,
} as const;

export const MOCK_DEMO_CAMPAIGN_CHARACTERS: readonly {
  character: CharacterBrief;
  campaign: { id: Id; name: string };
}[] = [
  {
    character: MOCK_DEMO_CHARACTER,
    campaign: { id: MOCK_DEMO_IDS.playerCampaign, name: MOCK_DEMO_CAMPAIGN_NAMES.player },
  },
  {
    character: MOCK_DEMO_SOLO_CHARACTER,
    campaign: { id: MOCK_DEMO_IDS.soloPlayerCampaign, name: MOCK_DEMO_CAMPAIGN_NAMES.soloPlayer },
  },
  {
    character: MOCK_DEMO_LONG_NAME_CHARACTER,
    campaign: {
      id: MOCK_DEMO_IDS.longNamesPlayerCampaign,
      name: MOCK_DEMO_CAMPAIGN_NAMES.longNamesPlayer,
    },
  },
];

export const MOCK_DEMO_GAME_MASTER_PARTY: readonly {
  character: CharacterBrief;
  owner: UserPublic;
}[] = [
  {
    character: {
      id: MOCK_DEMO_IDS.arwen,
      name: 'Arwen',
      status: 'active',
      level: 3,
      species: { id: 'mock-sylvan', name: 'Sylvain des cimes' },
      class: { id: 'mock-pathfinder', name: 'Éclaireur' },
    },
    owner: { id: MOCK_DEMO_IDS.arwenPlayer, username: 'Lysandre' },
  },
  {
    character: {
      id: MOCK_DEMO_IDS.borin,
      name: 'Borin',
      status: 'active',
      level: 3,
      species: { id: 'mock-stoneborn', name: 'Né-de-pierre' },
      class: { id: 'mock-cantor', name: 'Chantre' },
    },
    owner: { id: MOCK_DEMO_IDS.borinPlayer, username: 'Brannoc' },
  },
];
