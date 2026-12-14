import type { DifficultyRating, Encounter } from '../models/api/schema';
import { formatExperience } from './monsterSheet';

export const DIFFICULTY_LABELS: Record<DifficultyRating, string> = {
  trivial: 'Triviale',
  easy: 'Facile',
  medium: 'Moyenne',
  hard: 'Difficile',
  deadly: 'Mortelle',
};

export function creatureCountLabel(encounter: Pick<Encounter, 'creatures'>): string {
  const count = encounter.creatures.reduce((total, creature) => total + creature.count, 0);
  return count === 0 ? 'Aucune créature' : count === 1 ? '1 créature' : `${count} créatures`;
}

export interface DifficultyView {
  rating: DifficultyRating;
  label: string;
  totalXp: string;
  adjustedXp: string;
  partySize: string;
  gaugePercent: number;
  thresholds: {
    rating: DifficultyRating;
    label: string;
    xp: string;
    reached: boolean;
    position: number;
  }[];
}

const GAUGE_HEADROOM = 1.25;

function gaugePosition(xp: number, scale: number): number {
  return scale <= 0 ? 0 : Math.min(100, Math.round((xp / scale) * 1000) / 10);
}

export function toDifficultyView(difficulty: Encounter['difficulty']): DifficultyView {
  const highest = Math.max(0, ...difficulty.thresholds.map(({ xp }) => xp));
  const scale = Math.max(highest * GAUGE_HEADROOM, difficulty.adjustedXp);
  return {
    rating: difficulty.rating,
    label: DIFFICULTY_LABELS[difficulty.rating],
    totalXp: formatExperience(difficulty.totalXp),
    adjustedXp: formatExperience(difficulty.adjustedXp),
    partySize: difficulty.partySize === 1 ? '1 personnage' : `${difficulty.partySize} personnages`,
    gaugePercent: gaugePosition(difficulty.adjustedXp, scale),
    thresholds: difficulty.thresholds.map((threshold) => ({
      rating: threshold.rating,
      label: DIFFICULTY_LABELS[threshold.rating],
      xp: formatExperience(threshold.xp),
      reached: difficulty.adjustedXp >= threshold.xp,
      position: gaugePosition(threshold.xp, scale),
    })),
  };
}
