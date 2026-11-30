import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import { MOCK_DEMO_CHARACTER, MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';

describe('createMockCampaignRepository', () => {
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
