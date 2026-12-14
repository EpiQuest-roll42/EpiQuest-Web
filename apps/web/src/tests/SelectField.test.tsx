import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SelectField } from '../components/SelectField';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';

const OPTIONS = [
  { value: 'all', label: 'Toutes les tailles' },
  { value: 'large', label: 'Grande' },
];

describe('SelectField', () => {
  it('ties its label to the list and reports the chosen value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SelectField label="Taille" value="all" options={OPTIONS} onChange={onChange} />);

    const select = screen.getByRole('combobox', { name: 'Taille' });
    expect(select).toHaveValue('all');
    await user.selectOptions(select, 'Grande');

    expect(onChange).toHaveBeenCalledWith('large');
  });

  it('has no axe violation', async () => {
    const { container } = render(
      <SelectField label="Taille" value="large" options={OPTIONS} onChange={vi.fn()} />,
    );

    await expectNoAxeViolationsInBothPalettes(container);
  });
});
