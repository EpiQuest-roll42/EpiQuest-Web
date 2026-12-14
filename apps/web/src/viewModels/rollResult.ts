import type { RollResult, RollVisibility } from '../models/api/schema';

export interface RollResultView {
  key: string;
  title: string;
  expression: string;
  detail: string;
  total: number;
  visibility: RollVisibility;
  visibilityLabel: string;
  createdAt: string;
}

export const ROLL_VISIBILITY_LABELS: Record<RollVisibility, string> = {
  public: 'jet public',
  private: 'jet privé',
  hidden: 'jet caché (MJ)',
};

const ADVANTAGE_LABELS = { advantage: 'avec avantage', disadvantage: 'avec désavantage' } as const;

function termDetail(term: RollResult['terms'][number]): string {
  if (term.kind === 'constant') {
    return String(term.value);
  }
  const dice = term.dice.map(({ value, kept }) => (kept ? String(value) : `${value} écarté`));
  return `[${dice.join(', ')}]`;
}

export function rollDetail(roll: Pick<RollResult, 'terms' | 'advantage'>): string {
  const detail = roll.terms
    .map((term, index) => {
      const text = termDetail(term);
      if (index === 0) {
        return term.sign === 'minus' ? `− ${text}` : text;
      }
      return `${term.sign === 'minus' ? '−' : '+'} ${text}`;
    })
    .join(' ');
  return roll.advantage === 'none' ? detail : `${detail} (${ADVANTAGE_LABELS[roll.advantage]})`;
}

export function toRollResultView(roll: RollResult, title: string): RollResultView {
  return {
    key: roll.id ?? `${roll.createdAt}-${roll.expression}`,
    title,
    expression: roll.expression,
    detail: rollDetail(roll),
    total: roll.total,
    visibility: roll.visibility,
    visibilityLabel: ROLL_VISIBILITY_LABELS[roll.visibility],
    createdAt: roll.createdAt,
  };
}

export function rollAnnouncement(view: RollResultView): string {
  return `${view.title} : ${view.total} (${view.expression}, ${view.detail}), ${view.visibilityLabel}.`;
}
