import type {
  CampaignGmView,
  CampaignPlayerView,
  CampaignSummary,
  CampaignSummaryPage,
  CampaignView,
  CharacterBrief,
  Id,
  Invitation,
  InvitationPreview,
  Member,
  UserPublic,
} from '../api/schema';
import type { CharacterRepository } from './CharacterRepository';
import { clone, mockApiError, paginate } from './mockApi';
import type { CampaignRepository } from './CampaignRepository';
import {
  MOCK_DEMO_CAMPAIGN_NAMES,
  MOCK_DEMO_CHARACTER,
  MOCK_DEMO_CREATED_AT,
  MOCK_DEMO_GAME_MASTER_PARTY,
  MOCK_DEMO_IDS,
  MOCK_DEMO_JOINABLE_INVITATION_CODE,
  MOCK_DEMO_LONG_NAME_CHARACTER,
  MOCK_DEMO_OTHER_GAME_MASTER,
  MOCK_DEMO_SOLO_CHARACTER,
  MOCK_DEMO_UPDATED_AT,
  MOCK_DEMO_USER,
} from './mockDemoData';

const MOCK_DELAY_MS = 150;

const MOCK_GM: UserPublic = {
  id: MOCK_DEMO_USER.id,
  username: MOCK_DEMO_USER.username,
};

const CAPTAIN_GAME_MASTER: UserPublic = {
  id: '00000000-0000-4000-8300-000000000001',
  username: 'CapitaineAzur',
};

const FROST_GAME_MASTER: UserPublic = {
  id: '00000000-0000-4000-8300-000000000002',
  username: 'Selwyn_42',
};

const LONG_NAME_GAME_MASTER: UserPublic = {
  id: '00000000-0000-4000-8300-000000000003',
  username: 'GrandeArchivisteOrme',
};

function createInvitationCode(sequence: number): string {
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let remaining = sequence;
  let code = '';
  for (let index = 0; index < 10; index += 1) {
    code = `${alphabet[remaining % alphabet.length]}${code}`;
    remaining = Math.floor(remaining / alphabet.length);
  }
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}

function gameMasterCampaign(
  sequence: number,
  name: string,
  playerCount: number,
  createdAt: string,
): CampaignGmView {
  const code = createInvitationCode(1000 + sequence);
  return {
    viewerRole: 'gm',
    id: `00000000-0000-4000-8100-${String(sequence).padStart(12, '0')}`,
    name,
    gm: MOCK_GM,
    playerCount,
    invitation: { code, url: `http://localhost:5173/rejoindre#${code}`, createdAt },
    createdAt,
  };
}

const initialCampaigns: CampaignView[] = [
  {
    viewerRole: 'gm',
    id: MOCK_DEMO_IDS.gameMasterCampaign,
    name: MOCK_DEMO_CAMPAIGN_NAMES.gameMaster,
    description: 'Une campagne pour aventuriers débutants.',
    gm: MOCK_GM,
    playerCount: 2,
    invitation: {
      code: '7KQ2M-9XMAT',
      url: 'http://localhost:5173/rejoindre#7KQ2M-9XMAT',
      createdAt: MOCK_DEMO_CREATED_AT,
    },
    createdAt: MOCK_DEMO_CREATED_AT,
  } satisfies CampaignGmView,
  {
    viewerRole: 'player',
    id: MOCK_DEMO_IDS.playerCampaign,
    name: MOCK_DEMO_CAMPAIGN_NAMES.player,
    description: 'Une expédition au-delà des montagnes.',
    gm: MOCK_DEMO_OTHER_GAME_MASTER,
    playerCount: 4,
    myCharacter: MOCK_DEMO_CHARACTER,
    createdAt: MOCK_DEMO_UPDATED_AT,
  } satisfies CampaignPlayerView,
  {
    ...gameMasterCampaign(101, 'La Crypte du Veilleur', 0, '2026-10-30T20:30:00Z'),
    description: "Prête à jouer : aucun joueur n'a encore rejoint.",
  },
  {
    viewerRole: 'player',
    id: '00000000-0000-4000-8100-000000000003',
    name: 'Le Phare des Noyés',
    gm: CAPTAIN_GAME_MASTER,
    playerCount: 5,
    myCharacter: null,
    createdAt: '2026-10-27T18:00:00Z',
  } satisfies CampaignPlayerView,
  gameMasterCampaign(
    102,
    "Les Chroniques des Sept Rivières et du Royaume englouti d'Ys",
    3,
    '2026-10-24T17:45:00Z',
  ),
  {
    viewerRole: 'player',
    id: MOCK_DEMO_IDS.soloPlayerCampaign,
    name: MOCK_DEMO_CAMPAIGN_NAMES.soloPlayer,
    description: 'Une partie à deux : un MJ, un joueur.',
    gm: FROST_GAME_MASTER,
    playerCount: 1,
    myCharacter: MOCK_DEMO_SOLO_CHARACTER,
    createdAt: '2026-10-21T19:15:00Z',
  } satisfies CampaignPlayerView,
  {
    viewerRole: 'player',
    id: MOCK_DEMO_IDS.longNamesPlayerCampaign,
    name: MOCK_DEMO_CAMPAIGN_NAMES.longNamesPlayer,
    gm: LONG_NAME_GAME_MASTER,
    playerCount: 6,
    myCharacter: MOCK_DEMO_LONG_NAME_CHARACTER,
    createdAt: '2026-10-18T20:00:00Z',
  } satisfies CampaignPlayerView,
  {
    ...gameMasterCampaign(110, 'La Tour sans Porte', 4, '2026-10-12T19:00:00Z'),
    description: 'Une tour sans entrée, au milieu des marais.',
  },
];

function extraGameMasterCampaigns(count: number): CampaignView[] {
  return Array.from({ length: count }, (_, index) =>
    gameMasterCampaign(
      200 + index,
      `Campagne d'essai ${index + 1}`,
      index % 6,
      new Date(Date.UTC(2026, 0, 1) - index * 86_400_000).toISOString(),
    ),
  );
}

const joinableCampaigns = new Map<string, CampaignPlayerView>([
  [
    MOCK_DEMO_JOINABLE_INVITATION_CODE,
    {
      viewerRole: 'player',
      id: MOCK_DEMO_IDS.joinableCampaign,
      name: MOCK_DEMO_CAMPAIGN_NAMES.joinable,
      description: 'Une forteresse côtière que la marée isole deux fois par jour.',
      gm: CAPTAIN_GAME_MASTER,
      playerCount: 3,
      myCharacter: null,
      createdAt: '2026-11-05T19:00:00Z',
    },
  ],
]);

const INVITATION_CODE_INPUT_PATTERN = /^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/i;

function delay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
}

const OTHER_PLAYER_NAMES = ['Kaelen', 'Ombrelune', 'Fenwick', 'Iriel_9', 'Tavros', 'Corvin'];

function initialMembers(campaign: CampaignView, campaignIndex: number): Member[] {
  const joinedAt = campaign.createdAt;
  const gameMaster: Member = { user: campaign.gm, role: 'gm', character: null, joinedAt };
  if (campaign.id === MOCK_DEMO_IDS.gameMasterCampaign) {
    return [
      gameMaster,
      ...MOCK_DEMO_GAME_MASTER_PARTY.map(({ character, owner }) => ({
        user: owner,
        role: 'player' as const,
        character,
        joinedAt,
      })),
    ];
  }
  const players: Member[] =
    campaign.viewerRole === 'player'
      ? [{ user: MOCK_GM, role: 'player', character: campaign.myCharacter ?? null, joinedAt }]
      : [];
  while (players.length < campaign.playerCount) {
    const index = players.length;
    players.push({
      user: {
        id: `00000000-0000-4000-8700-${String(campaignIndex * 10 + index).padStart(12, '0')}`,
        username: OTHER_PLAYER_NAMES[index % OTHER_PLAYER_NAMES.length] ?? 'Joueur',
      },
      role: 'player',
      character: null,
      joinedAt,
    });
  }
  return [gameMaster, ...players];
}

export interface MockCampaignRepositoryOptions {
  characters?: Pick<CharacterRepository, 'get'> & {
    assignCampaign?: (characterId: Id, campaign: { id: Id; name: string } | null) => void;
  };
  extraGameMasterCampaigns?: number;
}

function toSummary(campaign: CampaignView): CampaignSummary {
  return {
    id: campaign.id,
    name: campaign.name,
    myRole: campaign.viewerRole,
    gm: campaign.gm,
    playerCount: campaign.playerCount,
    ...(campaign.viewerRole === 'player' && campaign.myCharacter !== undefined
      ? { myCharacter: campaign.myCharacter }
      : {}),
    updatedAt: campaign.createdAt,
  };
}

export function createMockCampaignRepository(
  options: MockCampaignRepositoryOptions = {},
): CampaignRepository {
  const startingCampaigns = [
    ...initialCampaigns,
    ...extraGameMasterCampaigns(options.extraGameMasterCampaigns ?? 0),
  ];
  const campaigns = new Map(startingCampaigns.map((campaign) => [campaign.id, clone(campaign)]));
  const members = new Map(
    startingCampaigns.map((campaign, index) => [campaign.id, initialMembers(campaign, index)]),
  );
  let nextCampaignId = 13;

  function findCampaign(campaignId: Id, instance: string): CampaignView {
    const campaign = campaigns.get(campaignId);
    if (campaign === undefined) {
      throw mockApiError(404, 'The requested campaign was not found.', instance);
    }
    return campaign;
  }

  function findGmCampaign(campaignId: Id, instance: string): CampaignGmView {
    const campaign = findCampaign(campaignId, instance);
    if (campaign.viewerRole !== 'gm') {
      throw mockApiError(403, 'Only the game master can do this.', instance);
    }
    return campaign;
  }

  function membersOf(campaignId: Id): Member[] {
    return members.get(campaignId) ?? [];
  }

  function checkCampaignFields(
    input: { name?: string; description?: string | null },
    instance: string,
  ): void {
    const name = input.name === undefined ? undefined : [...input.name.trim()].length;
    if (name !== undefined && (name < 3 || name > 60)) {
      throw mockApiError(400, 'The campaign name is invalid.', instance, [
        name < 3
          ? { field: 'name', code: 'too_short', params: { min: 3 } }
          : { field: 'name', code: 'too_long', params: { max: 60 } },
      ]);
    }
    if (typeof input.description === 'string' && [...input.description].length > 2000) {
      throw mockApiError(400, 'The campaign description is too long.', instance, [
        { field: 'description', code: 'too_long', params: { max: 2000 } },
      ]);
    }
  }

  function findInvitedCampaign(code: string, instance: string): CampaignView {
    if (!INVITATION_CODE_INPUT_PATTERN.test(code)) {
      throw mockApiError(400, 'The invitation code is invalid.', instance, [
        { field: 'code', code: 'invalid_format' },
      ]);
    }

    const normalizedCode = code.toUpperCase();
    const joinable = joinableCampaigns.get(normalizedCode);
    const campaign =
      joinable === undefined
        ? [...campaigns.values()].find(
            (candidate) =>
              candidate.viewerRole === 'gm' && candidate.invitation.code === normalizedCode,
          )
        : (campaigns.get(joinable.id) ?? joinable);
    if (campaign === undefined) {
      throw mockApiError(404, 'The invitation code is unknown.', instance);
    }
    return campaign;
  }

  return {
    async list(params): Promise<CampaignSummaryPage> {
      await delay();

      const filtered = [...campaigns.values()]
        .filter((campaign) => params?.role === undefined || campaign.viewerRole === params.role)
        .map(toSummary);

      return paginate(filtered, params, '/campaigns');
    },

    async get(campaignId): Promise<CampaignView> {
      await delay();

      const campaign = campaigns.get(campaignId);
      if (campaign === undefined) {
        throw mockApiError(
          404,
          'The requested campaign was not found.',
          `/campaigns/${campaignId}`,
        );
      }
      return clone(campaign);
    },

    async create(input): Promise<CampaignGmView> {
      await delay();
      checkCampaignFields(input, '/campaigns');

      const sequence = nextCampaignId++;
      const id = `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`;
      const createdAt = new Date().toISOString();
      const invitationCode = createInvitationCode(sequence);
      const campaign: CampaignGmView = {
        viewerRole: 'gm',
        id,
        name: input.name,
        ...(input.description === undefined ? {} : { description: input.description }),
        gm: MOCK_GM,
        playerCount: 0,
        invitation: {
          code: invitationCode,
          url: `http://localhost:5173/rejoindre#${invitationCode}`,
          createdAt,
        },
        createdAt,
      };
      campaigns.set(campaign.id, campaign);
      members.set(campaign.id, [
        { user: MOCK_GM, role: 'gm', character: null, joinedAt: createdAt },
      ]);
      return clone(campaign);
    },

    async lookupInvitation(code): Promise<InvitationPreview> {
      await delay();

      const campaign = findInvitedCampaign(code, '/invitations/lookup');
      return clone({
        campaignName: campaign.name,
        gm: campaign.gm,
        playerCount: campaign.playerCount,
      });
    },

    async join(input): Promise<CampaignPlayerView> {
      await delay();

      const campaign = findInvitedCampaign(input.code, '/campaigns/join');
      if (campaign.viewerRole === 'gm' || campaigns.has(campaign.id)) {
        throw mockApiError(
          409,
          'The user is already a member of this campaign.',
          '/campaigns/join',
          [{ field: 'code', code: 'already_member' }],
        );
      }

      const joined: CampaignPlayerView = {
        ...clone(campaign),
        playerCount: campaign.playerCount + 1,
      };
      campaigns.set(joined.id, joined);
      members.set(joined.id, [
        ...(members.get(joined.id) ?? [
          { user: joined.gm, role: 'gm', character: null, joinedAt: joined.createdAt },
        ]),
        { user: MOCK_GM, role: 'player', character: null, joinedAt: new Date().toISOString() },
      ]);
      return clone(joined);
    },

    async update(campaignId, input): Promise<CampaignGmView> {
      await delay();
      const instance = `/campaigns/${campaignId}`;
      const campaign = findGmCampaign(campaignId, instance);
      checkCampaignFields(input, instance);
      if (input.name !== undefined) {
        campaign.name = input.name.trim();
      }
      if (input.description !== undefined) {
        campaign.description = input.description;
      }
      return clone(campaign);
    },

    async remove(campaignId): Promise<void> {
      await delay();
      findGmCampaign(campaignId, `/campaigns/${campaignId}`);
      campaigns.delete(campaignId);
      members.delete(campaignId);
    },

    async getInvitation(campaignId): Promise<Invitation> {
      await delay();
      return clone(findGmCampaign(campaignId, `/campaigns/${campaignId}/invitation`).invitation);
    },

    async listMembers(campaignId, params) {
      await delay();
      const instance = `/campaigns/${campaignId}/members`;
      findCampaign(campaignId, instance);
      return paginate(membersOf(campaignId), params, instance);
    },

    async setMyCharacter(campaignId, input): Promise<Member> {
      await delay();
      const instance = `/campaigns/${campaignId}/members/me/character`;
      const campaign = findCampaign(campaignId, instance);
      if (campaign.viewerRole !== 'player') {
        throw mockApiError(403, 'The game master has no character.', instance);
      }
      const sheet =
        options.characters === undefined
          ? null
          : await options.characters.get(input.characterId).catch(() => null);
      if (sheet === null || sheet.view !== 'owner') {
        throw mockApiError(404, 'The requested character was not found.', instance);
      }
      if (sheet.campaign !== null && sheet.campaign.id !== campaignId) {
        throw mockApiError(409, 'The character is already in another campaign.', instance, [
          { field: 'characterId', code: 'character_already_in_campaign' },
        ]);
      }
      const brief: CharacterBrief = {
        id: sheet.id,
        name: sheet.name,
        status: sheet.status,
        level: sheet.level,
        species: sheet.species,
        class: sheet.class,
      };
      const previous = campaign.myCharacter ?? null;
      if (previous !== null && previous.id !== brief.id) {
        options.characters?.assignCampaign?.(previous.id, null);
      }
      options.characters?.assignCampaign?.(brief.id, { id: campaign.id, name: campaign.name });
      campaign.myCharacter = brief;
      const member = membersOf(campaignId).find(({ user }) => user.id === MOCK_GM.id);
      if (member === undefined) {
        throw mockApiError(404, 'The user is not a member of this campaign.', instance);
      }
      member.character = brief;
      return clone(member);
    },

    async removeMember(campaignId, userId): Promise<void> {
      await delay();
      const instance = `/campaigns/${campaignId}/members/${userId}`;
      const campaign = findGmCampaign(campaignId, instance);
      if (userId === MOCK_GM.id) {
        throw mockApiError(409, 'The game master cannot remove themself.', instance, [
          { field: 'userId', code: 'cannot_remove_self' },
        ]);
      }
      const list = membersOf(campaignId);
      if (!list.some(({ user }) => user.id === userId)) {
        throw mockApiError(404, 'The user is not a member of this campaign.', instance);
      }
      members.set(
        campaignId,
        list.filter(({ user }) => user.id !== userId),
      );
      campaign.playerCount = Math.max(0, campaign.playerCount - 1);
    },

    async leave(campaignId): Promise<void> {
      await delay();
      const instance = `/campaigns/${campaignId}/leave`;
      const campaign = findCampaign(campaignId, instance);
      if (campaign.viewerRole === 'gm') {
        throw mockApiError(409, 'The game master cannot leave the campaign.', instance, [
          { field: 'campaignId', code: 'gm_cannot_leave' },
        ]);
      }
      if (campaign.myCharacter !== undefined && campaign.myCharacter !== null) {
        options.characters?.assignCampaign?.(campaign.myCharacter.id, null);
      }
      campaigns.delete(campaignId);
      members.set(
        campaignId,
        membersOf(campaignId).filter(({ user }) => user.id !== MOCK_GM.id),
      );
    },
  };
}
