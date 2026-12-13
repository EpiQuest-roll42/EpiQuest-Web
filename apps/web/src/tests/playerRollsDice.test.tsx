import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RollResult } from '../models/api/schema';
import { createMockRollResult } from '../models/repositories/mockDice';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import type { PlayerRollRepository } from '../models/repositories/PlayerRollRepository';
import { usePlayerRolls } from '../viewModels/usePlayerRolls';
import { renderViewModel } from './renderViewModel';

const animateDice = vi.fn();

vi.mock('../app/diceAnimationHooks', () => ({ useDiceAnimation: () => animateDice }));

function publicRoll(id: string, visibility: RollResult['visibility'] = 'public'): RollResult {
  return { ...createMockRollResult('1d20'), id, visibility };
}

describe('player display rolls', () => {
  it('throws the dice of the new public rolls only, not those already shown', async () => {
    const first = publicRoll('00000000-0000-4000-8000-000000000901');
    const second = publicRoll('00000000-0000-4000-8000-000000000902');
    const hidden = publicRoll('00000000-0000-4000-8000-000000000903', 'hidden');
    const listLatestPublicRolls = vi
      .fn<PlayerRollRepository['listLatestPublicRolls']>()
      .mockResolvedValueOnce([first])
      .mockResolvedValueOnce([hidden, second, first]);
    const { result } = renderViewModel(() => usePlayerRolls('display-token'), {
      repositories: { playerRolls: { listLatestPublicRolls } },
      path: '/vue-joueurs/:campaignId',
      initialEntry: `/vue-joueurs/${MOCK_DEMO_IDS.gameMasterCampaign}`,
    });

    await waitFor(() => expect(result.current.rolls).toHaveLength(1));
    expect(animateDice).not.toHaveBeenCalled();

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.rolls).toHaveLength(2));
    expect(animateDice).toHaveBeenCalledTimes(1);
    expect(animateDice.mock.calls[0]?.[0]).toEqual([
      expect.objectContaining({ id: second.id, terms: second.terms }),
    ]);
  });
});
