import { describe, expect, it } from 'vitest';
import { toDifficultyView } from '../viewModels/encounters';

const THRESHOLDS = [
  { rating: 'easy', xp: 200 },
  { rating: 'medium', xp: 400 },
  { rating: 'hard', xp: 600 },
  { rating: 'deadly', xp: 800 },
] as const;

describe('toDifficultyView', () => {
  it('places the thresholds and the adjusted XP on a gauge that leaves room after Mortelle', () => {
    const view = toDifficultyView({
      rating: 'medium',
      totalXp: 300,
      adjustedXp: 500,
      partySize: 4,
      thresholds: THRESHOLDS.map((threshold) => ({ ...threshold })),
    });

    expect(view.rating).toBe('medium');
    expect(view.thresholds.map(({ position }) => position)).toEqual([20, 40, 60, 80]);
    expect(view.gaugePercent).toBe(50);
    expect(view.thresholds.map(({ reached }) => reached)).toEqual([true, true, false, false]);
  });

  it('stretches the gauge when the encounter is far above Mortelle', () => {
    const view = toDifficultyView({
      rating: 'deadly',
      totalXp: 2000,
      adjustedXp: 4000,
      partySize: 4,
      thresholds: THRESHOLDS.map((threshold) => ({ ...threshold })),
    });

    expect(view.gaugePercent).toBe(100);
    expect(view.thresholds[3]?.position).toBe(20);
  });
});
