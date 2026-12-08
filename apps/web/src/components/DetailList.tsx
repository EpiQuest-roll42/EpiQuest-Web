import type { ReactNode } from 'react';

export interface Detail {
  term: string;
  value: ReactNode;
}

export function DetailList({ details }: { details: readonly Detail[] }) {
  return (
    <dl className="detail-list">
      {details.map(({ term, value }) => (
        <div key={term} className="detail-list__item">
          <dt className="detail-list__term">{term}</dt>
          <dd className="detail-list__value">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
