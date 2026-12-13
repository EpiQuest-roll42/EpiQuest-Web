export interface RollResultProps {
  title: string;
  expression: string;
  detail: string;
  total: number;
  visibilityLabel: string;
  outcome?: string;
}

export function RollResult({
  title,
  expression,
  detail,
  total,
  visibilityLabel,
  outcome,
}: RollResultProps) {
  return (
    <div className="roll-result">
      <p className="roll-result__title">{title}</p>
      <p className="roll-result__line">
        <code className="roll-result__expression">{expression}</code>{' '}
        <span aria-hidden="true">=</span>
        <span className="visually-hidden">, total</span>{' '}
        <strong className="roll-result__total">{total}</strong>
      </p>
      <p className="roll-result__detail">
        {detail} · {visibilityLabel}
        {outcome === undefined ? null : <> · {outcome}</>}
      </p>
    </div>
  );
}
