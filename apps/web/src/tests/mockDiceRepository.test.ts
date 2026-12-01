import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createMockDiceRepository } from '../models/repositories/mockDiceRepository';
import { MOCK_DEMO_CHARACTER, MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';

const campaignId = MOCK_DEMO_IDS.playerCampaign;
const characterId = MOCK_DEMO_CHARACTER.id;

describe('createMockDiceRepository', () => {
  it('starts with deterministic rolls linked to the demonstration campaigns', async () => {
    const repository = createMockDiceRepository();
    const characterRolls = await repository.listCampaignRolls(MOCK_DEMO_IDS.playerCampaign, {
      characterId: MOCK_DEMO_CHARACTER.id,
    });

    expect(characterRolls.items).toMatchObject([
      {
        id: MOCK_DEMO_IDS.characterRoll,
        campaignId: MOCK_DEMO_IDS.playerCampaign,
        character: { id: MOCK_DEMO_CHARACTER.id, name: MOCK_DEMO_CHARACTER.name },
      },
    ]);
    await expect(repository.get(MOCK_DEMO_IDS.campaignRoll)).resolves.toMatchObject({
      campaignId: MOCK_DEMO_IDS.gameMasterCampaign,
      visibility: 'public',
    });
  });

  it('creates deterministic typed rolls and stores campaign rolls', async () => {
    const repository = createMockDiceRepository();
    const input = {
      expression: '2d6+3',
      campaignId,
      characterId,
      advantage: 'none' as const,
    };

    const first = await repository.roll(input);
    const second = await repository.roll(input);

    expect(first).toMatchObject({
      expression: '2d6+3',
      visibility: 'public',
      campaignId,
      character: { id: characterId },
      terms: [{ kind: 'dice' }, { kind: 'constant' }],
    });
    expect(first.total).toBe(second.total);
    if (first.id === null) {
      throw new Error('Campaign rolls must have an identifier.');
    }
    await expect(repository.get(first.id)).resolves.toEqual(first);
  });

  it('keeps personal rolls private and rejects invalid expressions', async () => {
    const repository = createMockDiceRepository();
    const personalRoll = await repository.roll({ expression: '1d20' });

    expect(personalRoll).toMatchObject({
      id: null,
      visibility: 'private',
      campaignId: null,
    });
    await expect(repository.get('00000000-0000-4000-8000-000000000999')).rejects.toMatchObject({
      problem: { type: '/problems/not-found', status: 404 },
    });
    await expect(repository.roll({ expression: 'invalid' })).rejects.toBeInstanceOf(ApiError);
  });

  it('filters, paginates, and rejects mutually exclusive session filters', async () => {
    const repository = createMockDiceRepository();
    await repository.roll({ expression: '1d20', campaignId, characterId });
    await repository.roll({ expression: '2d6', campaignId, characterId });
    await repository.roll({
      expression: '1d8',
      campaignId: MOCK_DEMO_IDS.gameMasterCampaign,
    });

    const page = await repository.listCampaignRolls(campaignId, {
      characterId,
      limit: 1,
    });
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.character?.id).toBe(characterId);
    expect(page.nextCursor).toBe('1');

    await expect(
      repository.listCampaignRolls(campaignId, {
        sessionId: '00000000-0000-4000-8000-000000000031',
        session: 'current',
      }),
    ).rejects.toMatchObject({
      problem: { type: '/problems/validation-error', status: 400 },
    });
    await expect(repository.listCampaignRolls(campaignId, { session: 'current' })).resolves.toEqual(
      {
        items: [],
        nextCursor: null,
      },
    );
  });
});
