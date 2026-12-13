export type DieShape = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20';

export interface DiceOverlayDie {
  shape: DieShape;
  labels: readonly string[];
  resultIndex: number;
  kept: boolean;
}
