import { describe, expect, it } from 'vitest';
import type { CampaignRole, CampaignSummary } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import type { CampaignRepository } from '../models/repositories/CampaignRepository';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import {
  MOCK_DEMO_CAMPAIGN_NAMES,
  MOCK_DEMO_CHARACTER,
  MOCK_DEMO_IDS,
  MOCK_DEMO_JOINABLE_INVITATION_CODE,
} from '../models/repositories/mockDemoData';

async function listAllCampaigns(
  repository: CampaignRepository,
  role?: CampaignRole,
): Promise<CampaignSummary[]> {
  const campaigns: CampaignSummary[] = [];
  let cursor: string | null = null;
  do {
    const page = await repository.list({
      ...(role === undefined ? {} : { role }),
      ...(cursor === null ? {} : { cursor }),
      limit: 100,
    });
    campaigns.push(...page.items);
    cursor = page.nextCursor ?? null;
  } while (cursor !== null);
  return campaigns;
}

describe('createMockCampaignRepository', () => {
  it('covers the cases of the campaign list screen', async () => {
    const campaigns = await listAllCampaigns(createMockCampaignRepository());

    expect(campaigns.some((campaign) => campaign.myRole === 'gm')).toBe(true);
    expect(campaigns.some((campaign) => campaign.myRole === 'player')).toBe(true);
    expect(campaigns.some((campaign) => campaign.playerCount === 0)).toBe(true);
    expect(campaigns.some((campaign) => campaign.playerCount === 1)).toBe(true);
    expect(
      campaigns.some((campaign) => campaign.myRole === 'player' && campaign.myCharacter === null),
    ).toBe(true);
    expect(Math.max(...campaigns.map((campaign) => campaign.name.length))).toBe(60);
    expect(Math.max(...campaigns.map((campaign) => campaign.gm.username.length))).toBe(20);
    expect(Math.max(...campaigns.map((campaign) => campaign.myCharacter?.name.length ?? 0))).toBe(
      60,
    );
  });

  it('keeps every campaign within the contract, each with its own id', async () => {
    const campaigns = await listAllCampaigns(createMockCampaignRepository());

    expect(new Set(campaigns.map((campaign) => campaign.id)).size).toBe(campaigns.length);
    for (const campaign of campaigns) {
      expect(campaign.name.trim().length).toBeGreaterThanOrEqual(3);
      expect(campaign.name.length).toBeLessThanOrEqual(60);
      expect(campaign.gm.username).toMatch(/^[a-zA-Z0-9_]{3,20}$/);
      expect(campaign.playerCount).toBeGreaterThanOrEqual(campaign.myRole === 'player' ? 1 : 0);
    }
  });

  it('gives each game master campaign its own invitation code', async () => {
    const repository = createMockCampaignRepository();
    const gameMasterCampaigns = await listAllCampaigns(repository, 'gm');

    const codes = await Promise.all(
      gameMasterCampaigns.map(async (campaign) => {
        const view = await repository.get(campaign.id);
        return view.viewerRole === 'gm' ? view.invitation.code : null;
      }),
    );
    expect(codes).not.toContain(null);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).not.toContain(MOCK_DEMO_JOINABLE_INVITATION_CODE);
  });

  it('starts with four campaigns run by the user', async () => {
    const gameMasterCampaigns = await listAllCampaigns(createMockCampaignRepository(), 'gm');

    expect(gameMasterCampaigns).toHaveLength(4);
  });

  it('needs more than one page with the default limit of the contract', async () => {
    const repository = createMockCampaignRepository({ extraGameMasterCampaigns: 20 });

    const firstPage = await repository.list();
    expect(firstPage.items).toHaveLength(20);
    expect(firstPage.nextCursor).toEqual(expect.any(String));

    const secondPage = await repository.list({ cursor: firstPage.nextCursor ?? '' });
    expect(secondPage.items.length).toBeGreaterThan(0);
    expect(secondPage.nextCursor).toBeNull();
    const ids = [...firstPage.items, ...secondPage.items].map((campaign) => campaign.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('splits the campaigns by role', async () => {
    const repository = createMockCampaignRepository();

    const allCampaigns = await listAllCampaigns(repository);
    const gameMasterCampaigns = await listAllCampaigns(repository, 'gm');
    const playerCampaigns = await listAllCampaigns(repository, 'player');

    expect(gameMasterCampaigns.every((campaign) => campaign.myRole === 'gm')).toBe(true);
    expect(playerCampaigns.every((campaign) => campaign.myRole === 'player')).toBe(true);
    expect(gameMasterCampaigns.length + playerCampaigns.length).toBe(allCampaigns.length);
  });

  it('returns independent data copies', async () => {
    const repository = createMockCampaignRepository();
    const campaign = await repository.get(MOCK_DEMO_IDS.gameMasterCampaign);
    campaign.name = 'Edited by a consumer';

    const freshCampaign = await repository.get(MOCK_DEMO_IDS.gameMasterCampaign);
    expect(freshCampaign.name).toBe('La Mine perdue');
  });

  it('links the player campaign to the synthetic character fixture', async () => {
    const repository = createMockCampaignRepository();

    await expect(repository.get(MOCK_DEMO_IDS.playerCampaign)).resolves.toMatchObject({
      viewerRole: 'player',
      myCharacter: MOCK_DEMO_CHARACTER,
      gm: { id: MOCK_DEMO_IDS.otherGameMaster },
    });
  });

  it('keeps state isolated between repository instances', async () => {
    const firstRepository = createMockCampaignRepository();
    const secondRepository = createMockCampaignRepository();

    const created = await firstRepository.create({ name: 'Nouvelle campagne' });
    expect(created.invitation.code).not.toBe(
      (await firstRepository.create({ name: 'Autre campagne' })).invitation.code,
    );
    expect(await firstRepository.get(created.id)).toHaveProperty('name', 'Nouvelle campagne');
    await expect(secondRepository.get(created.id)).rejects.toMatchObject({
      problem: {
        type: '/problems/not-found',
        title: 'Not Found',
        status: 404,
        detail: expect.any(String),
      },
    });
  });

  it('returns contract-shaped errors for invalid pagination', async () => {
    const repository = createMockCampaignRepository();

    await expect(repository.list({ limit: 101 })).rejects.toBeInstanceOf(ApiError);
    await expect(repository.list({ limit: 101 })).rejects.toMatchObject({
      problem: {
        type: '/problems/validation-error',
        title: 'Bad Request',
        status: 400,
      },
    });
  });
});

describe('createMockCampaignRepository invitations', () => {
  it('previews the demonstration campaign, whatever the case of the code', async () => {
    const repository = createMockCampaignRepository();

    await expect(
      repository.lookupInvitation(MOCK_DEMO_JOINABLE_INVITATION_CODE.toLowerCase()),
    ).resolves.toEqual({
      campaignName: MOCK_DEMO_CAMPAIGN_NAMES.joinable,
      gm: { id: '00000000-0000-4000-8300-000000000001', username: 'CapitaineAzur' },
      playerCount: 3,
    });
    const campaigns = await listAllCampaigns(repository);
    expect(campaigns.map((campaign) => campaign.id)).not.toContain(MOCK_DEMO_IDS.joinableCampaign);
  });

  it('joins the demonstration campaign as a player, without a character, and lists it', async () => {
    const repository = createMockCampaignRepository();

    const joined = await repository.join({ code: MOCK_DEMO_JOINABLE_INVITATION_CODE });

    expect(joined).toMatchObject({
      viewerRole: 'player',
      id: MOCK_DEMO_IDS.joinableCampaign,
      name: MOCK_DEMO_CAMPAIGN_NAMES.joinable,
      playerCount: 4,
      myCharacter: null,
    });
    expect(joined).not.toHaveProperty('invitation');
    const players = await listAllCampaigns(repository, 'player');
    expect(players.map((campaign) => campaign.id)).toContain(MOCK_DEMO_IDS.joinableCampaign);
    await expect(
      repository.lookupInvitation(MOCK_DEMO_JOINABLE_INVITATION_CODE),
    ).resolves.toMatchObject({ playerCount: 4 });
  });

  it('answers 409 already_member to a second join and to the code of an own campaign', async () => {
    const repository = createMockCampaignRepository();
    await repository.join({ code: MOCK_DEMO_JOINABLE_INVITATION_CODE });
    const conflict = {
      problem: {
        type: '/problems/conflict',
        status: 409,
        errors: [{ field: 'code', code: 'already_member' }],
      },
    };

    await expect(
      repository.join({ code: MOCK_DEMO_JOINABLE_INVITATION_CODE }),
    ).rejects.toMatchObject(conflict);
    await expect(repository.lookupInvitation('7KQ2M-9XMAT')).resolves.toMatchObject({
      campaignName: MOCK_DEMO_CAMPAIGN_NAMES.gameMaster,
    });
    await expect(repository.join({ code: '7KQ2M-9XMAT' })).rejects.toMatchObject(conflict);
  });

  it('answers 404 to an unknown code and 400 to a code out of the contract format', async () => {
    const repository = createMockCampaignRepository();

    await expect(repository.lookupInvitation('ZZZZZ-ZZZZZ')).rejects.toMatchObject({
      problem: { type: '/problems/not-found', status: 404 },
    });
    await expect(repository.join({ code: 'ZZZZZ-ZZZZZ' })).rejects.toMatchObject({
      problem: { status: 404 },
    });
    for (const code of ['7KQ2M9XMAT', 'ABCDI-23456', '7KQ2M-9XMA']) {
      await expect(repository.lookupInvitation(code)).rejects.toMatchObject({
        problem: {
          type: '/problems/validation-error',
          status: 400,
          errors: [{ field: 'code', code: 'invalid_format' }],
        },
      });
    }
  });

  it('keeps joins isolated between repository instances', async () => {
    await createMockCampaignRepository().join({ code: MOCK_DEMO_JOINABLE_INVITATION_CODE });

    await expect(
      createMockCampaignRepository().join({ code: MOCK_DEMO_JOINABLE_INVITATION_CODE }),
    ).resolves.toMatchObject({ playerCount: 4 });
  });
});
