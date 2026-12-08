import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DetailList } from '../components/DetailList';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';

describe('DetailList', () => {
  it('pairs each value with its term, in order', () => {
    render(
      <DetailList
        details={[
          { term: 'MJ', value: 'CapitaineAzur' },
          { term: 'Joueurs', value: <strong>3 joueurs</strong> },
        ]}
      />,
    );

    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual(['MJ', 'Joueurs']);
    expect(screen.getAllByRole('definition').map((value) => value.textContent)).toEqual([
      'CapitaineAzur',
      '3 joueurs',
    ]);
  });

  it('has no axe violation', async () => {
    const { container } = render(<DetailList details={[{ term: 'MJ', value: 'CapitaineAzur' }]} />);

    await expectNoAxeViolationsInBothPalettes(container);
  });
});
