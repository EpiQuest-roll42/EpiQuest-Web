import { describe, expect, it } from 'vitest';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { createMockDiceRepository } from '../models/repositories/mockDiceRepository';
import { createMockMapRepository } from '../models/repositories/mockMapRepository';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import { createMockSrdRepository } from '../models/repositories/mockSrdRepository';
import { MOCK_DEMO_CHARACTER, MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';

describe('mock demonstration data', () => {
  it('connects the user, campaign, character, SRD, map, and dice fixtures', async () => {
    const user = await createMockSessionRepository().getCurrentUser();
    const campaigns = createMockCampaignRepository();
    const characters = createMockCharacterRepository();
    const dice = createMockDiceRepository();
    const maps = createMockMapRepository();
    const srd = createMockSrdRepository();

    expect(user?.id).toBe(MOCK_DEMO_IDS.user);
    await expect(campaigns.get(MOCK_DEMO_IDS.gameMasterCampaign)).resolves.toMatchObject({
      gm: { id: MOCK_DEMO_IDS.user },
    });
    await expect(campaigns.get(MOCK_DEMO_IDS.playerCampaign)).resolves.toMatchObject({
      myCharacter: MOCK_DEMO_CHARACTER,
    });
    await expect(characters.get(MOCK_DEMO_IDS.character)).resolves.toMatchObject({
      campaign: { id: MOCK_DEMO_IDS.playerCampaign },
      species: await srd.getSpecies('mock-human').then(({ id, name }) => ({ id, name })),
      class: await srd.getClass('mock-guardian').then(({ id, name }) => ({ id, name })),
    });
    await expect(dice.get(MOCK_DEMO_IDS.characterRoll)).resolves.toMatchObject({
      campaignId: MOCK_DEMO_IDS.playerCampaign,
      character: { id: MOCK_DEMO_CHARACTER.id, name: MOCK_DEMO_CHARACTER.name },
    });
    const map = await maps.getMap(MOCK_DEMO_IDS.map);
    expect(map.id).toBe(MOCK_DEMO_IDS.map);
    expect(map.tokens).toContainEqual(
      expect.objectContaining({
        kind: 'character',
        characterId: MOCK_DEMO_CHARACTER.id,
      }),
    );
    await expect(maps.listMaps(MOCK_DEMO_IDS.playerCampaign)).resolves.toMatchObject({
      items: [{ id: MOCK_DEMO_IDS.map }],
    });
  });
});
