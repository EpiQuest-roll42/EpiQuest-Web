import { describe, expect, it } from 'vitest';
import type { RollResult } from '../models/api/schema';
import { rollAnnouncement, rollDetail, toRollResultView } from '../viewModels/rollResult';

const ROLL: RollResult = {
  id: '00000000-0000-4000-8000-000000000041',
  expression: '4d6kh3+1',
  advantage: 'none',
  terms: [
    {
      kind: 'dice',
      sign: 'plus',
      count: 4,
      sides: 6,
      keep: { mode: 'highest', count: 3 },
      explode: false,
      reroll: null,
      dice: [
        { value: 6, kept: true, rerolledFrom: null, fromExplosion: false },
        { value: 2, kept: false, rerolledFrom: null, fromExplosion: false },
        { value: 5, kept: true, rerolledFrom: null, fromExplosion: false },
        { value: 4, kept: true, rerolledFrom: null, fromExplosion: false },
      ],
      subtotal: 15,
    },
    { kind: 'constant', sign: 'plus', value: 1 },
  ],
  total: 16,
  capped: false,
  visibility: 'private',
  roller: { id: '00000000-0000-4000-8000-000000000001', username: 'RolePlayMaster' },
  character: null,
  campaignId: null,
  sessionId: null,
  context: null,
  createdAt: '2026-11-03T10:00:00Z',
};

describe('roll result', () => {
  it('writes every die, marks the dropped ones and adds the constants', () => {
    expect(rollDetail(ROLL)).toBe('[6, 2 écarté, 5, 4] + 1');
  });

  it('writes a negative term and the advantage', () => {
    expect(
      rollDetail({
        advantage: 'advantage',
        terms: [ROLL.terms[0]!, { kind: 'constant', sign: 'minus', value: 2 }],
      }),
    ).toBe('[6, 2 écarté, 5, 4] − 2 (avec avantage)');
  });

  it('gives the title, the total and the visibility, then the sentence to announce', () => {
    const view = toRollResultView(ROLL, 'Caractéristique');

    expect(view).toMatchObject({
      key: ROLL.id,
      title: 'Caractéristique',
      expression: '4d6kh3+1',
      total: 16,
      visibilityLabel: 'jet privé',
    });
    expect(rollAnnouncement(view)).toBe(
      'Caractéristique : 16 (4d6kh3+1, [6, 2 écarté, 5, 4] + 1), jet privé.',
    );
  });
});
