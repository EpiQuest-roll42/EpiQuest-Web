import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { passwordStrength } from '../viewModels/passwordStrength';
import { useRegister, type RegisterScreenState } from '../viewModels/useRegister';
import { RegisterView } from '../views/RegisterView';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';

vi.mock('../viewModels/useRegister', () => ({
  useRegister: vi.fn(),
}));

const mockedUseRegister = vi.mocked(useRegister);

function createScreenState(overrides: Partial<RegisterScreenState> = {}): RegisterScreenState {
  return {
    username: '',
    setUsername: vi.fn(),
    email: '',
    setEmail: vi.fn(),
    password: '',
    setPassword: vi.fn(),
    confirmPassword: '',
    setConfirmPassword: vi.fn(),
    usernameError: null,
    emailError: null,
    passwordError: null,
    confirmPasswordError: null,
    formError: null,
    passwordStrength: passwordStrength(''),
    isSubmitting: false,
    focusRequest: null,
    submit: vi.fn(),
    ...overrides,
  };
}

describe('RegisterView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('labels its four fields, marks them as required and names their purpose for autofill', () => {
    mockedUseRegister.mockReturnValue(createScreenState());

    render(<RegisterView />);

    const expected = [
      [/^Pseudo/, 'username'],
      [/^Adresse e-mail/, 'email'],
      [/^Mot de passe/, 'new-password'],
      [/^Confirmer le mot de passe/, 'new-password'],
    ] as const;
    for (const [label, autoComplete] of expected) {
      const field = screen.getByLabelText(label);
      expect(field).toBeRequired();
      expect(field).toHaveAttribute('autocomplete', autoComplete);
    }
    expect(screen.getByLabelText(/^Mot de passe/)).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText(/^Confirmer le mot de passe/)).toHaveAttribute('type', 'password');
  });

  it('gives each password field its own value: typing the confirmation never sets the password', async () => {
    const user = userEvent.setup();
    const state = createScreenState();
    mockedUseRegister.mockReturnValue(state);
    render(<RegisterView />);

    await user.type(screen.getByLabelText(/^Confirmer le mot de passe/), 'a');

    expect(state.setConfirmPassword).toHaveBeenCalledWith('a');
    expect(state.setPassword).not.toHaveBeenCalled();
  });

  it('shows the rules of the contract before any error, in the description of each field (WCAG 3.3.2)', () => {
    mockedUseRegister.mockReturnValue(createScreenState());

    render(<RegisterView />);

    expect(screen.getByLabelText(/^Pseudo/)).toHaveAccessibleDescription(
      '3 à 20 caractères : lettres sans accent, chiffres et _.',
    );
    expect(screen.getByLabelText(/^Mot de passe/)).toHaveAccessibleDescription(
      /^12 à 128 caractères\./,
    );
  });

  it('shows the strength in words, read with the password field, and the state of each advice', () => {
    mockedUseRegister.mockReturnValue(
      createScreenState({
        password: 'MotDePasse12',
        passwordStrength: passwordStrength('MotDePasse12'),
      }),
    );

    render(<RegisterView />);

    const description = screen.getByLabelText(/^Mot de passe/).getAttribute('aria-describedby');
    const describedText = (description ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ');
    expect(describedText).toContain('Robustesse du mot de passe : Robuste');
    expect(describedText).toContain('12 caractères minimum (validé)');
    expect(describedText).toContain('Un caractère spécial (manquant)');

    const advice = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(advice.map((item) => item.textContent)).toEqual([
      '12 caractères minimum (validé)',
      'Une majuscule et un chiffre (validé)',
      'Un caractère spécial (manquant)',
    ]);
  });

  it('fills as many gauge segments as the level, hidden from screen readers', () => {
    mockedUseRegister.mockReturnValue(
      createScreenState({ passwordStrength: passwordStrength('MotDePasse12') }),
    );

    const { container } = render(<RegisterView />);

    const bar = container.querySelector('[aria-hidden="true"] > span')?.parentElement;
    expect(bar).toHaveAttribute('aria-hidden', 'true');
    expect(bar?.children).toHaveLength(4);
    expect(bar?.parentElement).toHaveAttribute('data-level', '3');
  });

  it('announces the strength label politely while the password is typed', () => {
    mockedUseRegister.mockReturnValue(
      createScreenState({ passwordStrength: passwordStrength('abc') }),
    );

    render(<RegisterView />);

    expect(screen.getByText('Faible').closest('[aria-live]')).toHaveAttribute(
      'aria-live',
      'polite',
    );
  });

  it('submits through the ViewModel, and keeps the button focusable while sending', async () => {
    const user = userEvent.setup();
    const state = createScreenState();
    mockedUseRegister.mockReturnValue(state);
    const { rerender } = render(<RegisterView />);

    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }));
    expect(state.submit).toHaveBeenCalledOnce();

    mockedUseRegister.mockReturnValue(createScreenState({ isSubmitting: true }));
    rerender(<RegisterView />);
    const button = screen.getByRole('button', { name: 'Créer mon compte' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).not.toBeDisabled();
  });

  it.each([
    ['username', /^Pseudo/],
    ['email', /^Adresse e-mail/],
    ['password', /^Mot de passe/],
    ['confirmPassword', /^Confirmer le mot de passe/],
  ] as const)('moves the focus to the %s field named by the ViewModel', (target, label) => {
    mockedUseRegister.mockReturnValue(createScreenState({ focusRequest: { target } }));

    render(<RegisterView />);

    expect(screen.getByLabelText(label)).toHaveFocus();
  });

  it('moves the focus to the form error after a 429', () => {
    mockedUseRegister.mockReturnValue(
      createScreenState({
        formError: 'Trop de tentatives, réessayez plus tard.',
        focusRequest: { target: 'form' },
      }),
    );

    render(<RegisterView />);

    expect(screen.getByRole('alert')).toHaveFocus();
  });

  it('shows the error of the confirmation in its description', () => {
    mockedUseRegister.mockReturnValue(
      createScreenState({
        confirmPasswordError: 'Les deux mots de passe ne sont pas identiques.',
      }),
    );

    render(<RegisterView />);

    const confirmation = screen.getByLabelText(/^Confirmer le mot de passe/);
    expect(confirmation).toHaveAttribute('aria-invalid', 'true');
    expect(confirmation).toHaveAccessibleDescription(
      'Les deux mots de passe ne sont pas identiques.',
    );
  });

  it('links to the login page', () => {
    mockedUseRegister.mockReturnValue(createScreenState());

    render(<RegisterView />);

    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute(
      'href',
      '/connexion',
    );
  });

  it('has no axe violations, empty and with errors, in both palettes', async () => {
    mockedUseRegister.mockReturnValue(createScreenState());
    const { container, rerender } = render(<RegisterView />);
    await expectNoAxeViolationsInBothPalettes(container);

    mockedUseRegister.mockReturnValue(
      createScreenState({
        usernameError: 'Ce pseudo est déjà utilisé.',
        confirmPasswordError: 'Les deux mots de passe ne sont pas identiques.',
        formError: 'Inscription impossible pour le moment. Réessayez.',
        passwordStrength: passwordStrength('MotDePasse12'),
      }),
    );
    rerender(<RegisterView />);
    await expectNoAxeViolationsInBothPalettes(container);
  });
});
