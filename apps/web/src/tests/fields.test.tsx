import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { USERNAME_HELP } from '../viewModels/usernameRules';
import { EmailField, InvitationCodeField, UsernameField } from '../views/fields';

const noop = () => {};

describe('preset fields', () => {
  it('asks the browser for the email address of the account', () => {
    render(<EmailField value="" onChange={noop} />);

    const field = screen.getByRole('textbox', { name: /Adresse e-mail/ });
    expect(field).toHaveAttribute('type', 'email');
    expect(field).toHaveAttribute('name', 'email');
    expect(field).toHaveAttribute('autocomplete', 'email');
    expect(field).toBeRequired();
  });

  it('keeps the username as typed, with its rules under the field', () => {
    render(<UsernameField value="" onChange={noop} error="Ce pseudo est déjà utilisé." />);

    const field = screen.getByRole('textbox', { name: /Pseudo/ });
    expect(field).toHaveAttribute('autocomplete', 'username');
    expect(field).toHaveAttribute('autocapitalize', 'none');
    expect(field).toHaveAttribute('spellcheck', 'false');
    expect(field).toHaveAccessibleDescription(`${USERNAME_HELP} Ce pseudo est déjà utilisé.`);
  });

  it('types the invitation code in capitals, without autocomplete nor spellcheck', () => {
    render(<InvitationCodeField value="" onChange={noop} help="Format : 7KQ2M-9XMAT" />);

    const field = screen.getByRole('textbox', { name: /Code d'invitation/ });
    expect(field).toHaveAttribute('name', 'invitationCode');
    expect(field).toHaveAttribute('autocomplete', 'off');
    expect(field).toHaveAttribute('autocapitalize', 'characters');
    expect(field).toHaveAttribute('spellcheck', 'false');
    expect(field).toHaveAccessibleDescription('Format : 7KQ2M-9XMAT');
  });
});
