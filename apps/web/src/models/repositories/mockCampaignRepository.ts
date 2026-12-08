import type {
  CampaignGmView,
  CampaignPlayerView,
  CampaignSummary,
  CampaignSummaryPage,
  CampaignView,
  InvitationPreview,
  Problem,
  UserPublic,
} from '../api/schema';
import { ApiError } from './ApiError';
import type { CampaignRepository } from './CampaignRepository';
import {
  MOCK_DEMO_CAMPAIGN_NAMES,
  MOCK_DEMO_CHARACTER,
  MOCK_DEMO_CREATED_AT,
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

const olderGameMasterCampaigns: [name: string, playerCount: number, createdAt: string][] = [
  ['La Tour sans Porte', 4, '2026-10-12T19:00:00Z'],
  ['Le Marché aux Ombres', 5, '2026-10-05T19:00:00Z'],
  ['Les Cloches de Valfroid', 3, '2026-09-28T19:00:00Z'],
  ['La Forêt qui Chante', 6, '2026-09-14T19:00:00Z'],
  ['Le Pont des Neuf Lanternes', 2, '2026-09-01T19:00:00Z'],
  ['Les Héritiers du Corbeau', 4, '2026-08-19T19:00:00Z'],
  ['Le Dernier Convoi', 1, '2026-08-03T19:00:00Z'],
  ['Les Jardins de Verre', 3, '2026-07-22T19:00:00Z'],
  ['La Nuit des Masques', 5, '2026-07-08T19:00:00Z'],
  ['Le Puits aux Échos', 2, '2026-06-25T19:00:00Z'],
  ['Les Loups de Haute-Lande', 4, '2026-06-10T19:00:00Z'],
  ['Le Sceau brisé', 3, '2026-05-27T19:00:00Z'],
  ["La Caravane d'Ambre", 6, '2026-05-11T19:00:00Z'],
  ['Le Temple englouti', 2, '2026-04-26T19:00:00Z'],
  ["Les Mines d'Argentfer", 4, '2026-04-09T19:00:00Z'],
  ["L'Archipel oublié", 5, '2026-03-21T19:00:00Z'],
];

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
  ...olderGameMasterCampaigns.map(([name, playerCount, createdAt], index) =>
    gameMasterCampaign(110 + index, name, playerCount, createdAt),
  ),
];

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

function createProblem(
  status: number,
  type: string,
  title: string,
  detail: string,
  instance: string,
  errors?: Problem['errors'],
): Problem {
  return {
    type,
    title,
    status,
    detail,
    instance,
    ...(errors === undefined ? {} : { errors }),
  };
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

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function createMockCampaignRepository(): CampaignRepository {
  const campaigns = new Map(initialCampaigns.map((campaign) => [campaign.id, clone(campaign)]));
  let nextCampaignId = 13;

  function findInvitedCampaign(code: string, instance: string): CampaignView {
    if (!INVITATION_CODE_INPUT_PATTERN.test(code)) {
      throw new ApiError(
        createProblem(
          400,
          '/problems/validation-error',
          'Bad Request',
          'The invitation code is invalid.',
          instance,
          [{ field: 'code', code: 'invalid_format' }],
        ),
      );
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
      throw new ApiError(
        createProblem(
          404,
          '/problems/not-found',
          'Not Found',
          'The invitation code is unknown or has been renewed.',
          instance,
        ),
      );
    }
    return campaign;
  }

  return {
    async list(params): Promise<CampaignSummaryPage> {
      await delay();

      const filtered = [...campaigns.values()]
        .filter((campaign) => params?.role === undefined || campaign.viewerRole === params.role)
        .map(toSummary);

      const start = params?.cursor === undefined ? 0 : Number(params.cursor);
      const limit = params?.limit ?? 20;
      if (
        !Number.isInteger(start) ||
        start < 0 ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100
      ) {
        throw new ApiError(
          createProblem(
            400,
            '/problems/validation-error',
            'Bad Request',
            'The cursor or limit is invalid.',
            '/campaigns',
          ),
        );
      }

      const items = filtered.slice(start, start + limit);
      const nextOffset = start + items.length;
      return clone({
        items,
        nextCursor: nextOffset < filtered.length ? String(nextOffset) : null,
      });
    },

    async get(campaignId): Promise<CampaignView> {
      await delay();

      const campaign = campaigns.get(campaignId);
      if (campaign === undefined) {
        throw new ApiError(
          createProblem(
            404,
            '/problems/not-found',
            'Not Found',
            'The requested campaign was not found.',
            `/campaigns/${campaignId}`,
          ),
        );
      }
      return clone(campaign);
    },

    async create(input): Promise<CampaignGmView> {
      await delay();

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
        playerCount: 1,
        invitation: {
          code: invitationCode,
          url: `http://localhost:5173/rejoindre#${invitationCode}`,
          createdAt,
        },
        createdAt,
      };
      campaigns.set(campaign.id, campaign);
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
        throw new ApiError(
          createProblem(
            409,
            '/problems/conflict',
            'Conflict',
            'The user is already a member of this campaign.',
            '/campaigns/join',
            [{ field: 'code', code: 'already_member' }],
          ),
        );
      }

      const joined: CampaignPlayerView = {
        ...clone(campaign),
        playerCount: campaign.playerCount + 1,
      };
      campaigns.set(joined.id, joined);
      return clone(joined);
    },
  };
}
