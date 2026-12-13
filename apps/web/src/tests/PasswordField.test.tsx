import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { PasswordField } from '../components/PasswordField';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';

function Field() {
  const [value, setValue] = useState('');
  return (
    <PasswordField
      label="Mot de passe actuel"
      autoComplete="current-password"
      value={value}
      onChange={setValue}
    />
  );
}

function input(): HTMLInputElement {
  const field = document.querySelector('input');
  if (field === null) throw new Error('The password input is missing.');
  return field;
}

describe('PasswordField', () => {
  it('hides the password and keeps it away from the spellchecker', () => {
    render(<Field />);

    expect(input()).toHaveAttribute('type', 'password');
    expect(input()).toHaveAccessibleName('Mot de passe actuel');
    expect(input()).toHaveAttribute('spellcheck', 'false');
    expect(input()).toHaveAttribute('autocapitalize', 'none');
    expect(input()).toHaveAttribute('autocomplete', 'current-password');
  });

  it('shows then hides the password with a button named after the field', async () => {
    const user = userEvent.setup();
    render(<Field />);
    await user.type(input(), 'Secret-123');

    await user.click(screen.getByRole('button', { name: 'Afficher : Mot de passe actuel' }));

    expect(input()).toHaveAttribute('type', 'text');
    expect(input()).toHaveValue('Secret-123');
    await user.click(screen.getByRole('button', { name: 'Masquer : Mot de passe actuel' }));
    expect(input()).toHaveAttribute('type', 'password');
  });

  it('never submits the form with its button', async () => {
    const user = userEvent.setup();
    let submitted = false;
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitted = true;
        }}
      >
        <Field />
      </form>,
    );

    await user.click(screen.getByRole('button', { name: /Afficher/ }));

    expect(submitted).toBe(false);
  });

  it('has no axe violations, hidden or shown, in both palettes', async () => {
    const user = userEvent.setup();
    const { container } = render(<Field />);

    await expectNoAxeViolationsInBothPalettes(container);
    await user.click(screen.getByRole('button', { name: /Afficher/ }));
    await expectNoAxeViolationsInBothPalettes(container);
  });
});
