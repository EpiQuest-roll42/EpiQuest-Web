import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginView } from '../views/LoginView';
import { useLogin, type LoginScreenState } from '../viewModels/useLogin';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';

vi.mock('../viewModels/useLogin', () => ({
  useLogin: vi.fn(),
}));

const mockedUseLogin = vi.mocked(useLogin);

function createScreenState(overrides: Partial<LoginScreenState> = {}): LoginScreenState {
  return {
    email: '',
    setEmail: vi.fn(),
    password: '',
    setPassword: vi.fn(),
    emailError: null,
    passwordError: null,
    formError: null,
    isSubmitting: false,
    focusRequest: null,
    submit: vi.fn(),
    ...overrides,
  };
}

describe('LoginView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('labels both fields, marks them as required and names their purpose for autofill', () => {
    mockedUseLogin.mockReturnValue(createScreenState());

    render(<LoginView />);

    const email = screen.getByLabelText(/Adresse e-mail/);
    const password = screen.getByLabelText(/Mot de passe/);
    expect(email).toHaveAttribute('type', 'email');
    expect(email).toHaveAttribute('autocomplete', 'email');
    expect(email).toBeRequired();
    expect(password).toHaveAttribute('type', 'password');
    expect(password).toHaveAttribute('autocomplete', 'current-password');
    expect(password).toBeRequired();
  });

  it('gives the typed values to the ViewModel', async () => {
    const user = userEvent.setup();
    const state = createScreenState();
    mockedUseLogin.mockReturnValue(state);
    render(<LoginView />);

    await user.type(screen.getByLabelText(/Adresse e-mail/), 'a');
    await user.type(screen.getByLabelText(/Mot de passe/), 'b');

    expect(state.setEmail).toHaveBeenCalledWith('a');
    expect(state.setPassword).toHaveBeenCalledWith('b');
  });

  it('submits through the ViewModel with the button and with Enter, without reloading', async () => {
    const user = userEvent.setup();
    const state = createScreenState();
    mockedUseLogin.mockReturnValue(state);
    render(<LoginView />);

    await user.click(screen.getByRole('button', { name: 'Se connecter' }));
    await user.type(screen.getByLabelText(/Mot de passe/), '{Enter}');

    expect(state.submit).toHaveBeenCalledTimes(2);
  });

  it('keeps the submit button focusable and busy while sending', () => {
    mockedUseLogin.mockReturnValue(createScreenState({ isSubmitting: true }));

    render(<LoginView />);

    const button = screen.getByRole('button', { name: 'Se connecter' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).not.toBeDisabled();
  });

  it('shows the field errors in the description of each field', () => {
    mockedUseLogin.mockReturnValue(
      createScreenState({
        emailError: 'Ce champ est obligatoire.',
        passwordError: 'Ce champ est obligatoire.',
      }),
    );

    render(<LoginView />);

    for (const label of [/Adresse e-mail/, /Mot de passe/]) {
      const field = screen.getByLabelText(label);
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveAccessibleDescription('Ce champ est obligatoire.');
    }
  });

  it('announces a form error in an alert, and shows none otherwise', () => {
    mockedUseLogin.mockReturnValue(createScreenState());
    const { rerender } = render(<LoginView />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    mockedUseLogin.mockReturnValue(
      createScreenState({ formError: 'Adresse e-mail ou mot de passe incorrect.' }),
    );
    rerender(<LoginView />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Adresse e-mail ou mot de passe incorrect.',
    );
  });

  it('moves the focus to the field named by the ViewModel after a failed submit', () => {
    mockedUseLogin.mockReturnValue(
      createScreenState({
        emailError: 'Ce champ est obligatoire.',
        focusRequest: { target: 'email' },
      }),
    );
    const { rerender } = render(<LoginView />);
    expect(screen.getByLabelText(/Adresse e-mail/)).toHaveFocus();

    mockedUseLogin.mockReturnValue(
      createScreenState({
        passwordError: 'Ce champ est obligatoire.',
        focusRequest: { target: 'password' },
      }),
    );
    rerender(<LoginView />);
    expect(screen.getByLabelText(/Mot de passe/)).toHaveFocus();
  });

  it('moves the focus to the form error, which can receive it, after a 401', () => {
    mockedUseLogin.mockReturnValue(
      createScreenState({
        formError: 'Adresse e-mail ou mot de passe incorrect.',
        focusRequest: { target: 'form' },
      }),
    );

    render(<LoginView />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveFocus();
    expect(alert).toHaveAttribute('tabindex', '-1');
  });

  it('does not move the focus while there is no failed submit', () => {
    mockedUseLogin.mockReturnValue(createScreenState({ emailError: 'Ce champ est obligatoire.' }));

    render(<LoginView />);

    expect(document.body).toHaveFocus();
  });

  it('does not take the focus back while the user types, only on a new failed submit', async () => {
    const user = userEvent.setup();
    const request = { target: 'email' } as const;
    mockedUseLogin.mockReturnValue(createScreenState({ focusRequest: request }));
    const { rerender } = render(<LoginView />);

    await user.click(screen.getByLabelText(/Mot de passe/));
    mockedUseLogin.mockReturnValue(createScreenState({ password: 'a', focusRequest: request }));
    rerender(<LoginView />);
    expect(screen.getByLabelText(/Mot de passe/)).toHaveFocus();

    mockedUseLogin.mockReturnValue(createScreenState({ focusRequest: { target: 'email' } }));
    rerender(<LoginView />);
    expect(screen.getByLabelText(/Adresse e-mail/)).toHaveFocus();
  });

  it('links to the sign-up page', () => {
    mockedUseLogin.mockReturnValue(createScreenState());

    render(<LoginView />);

    expect(screen.getByRole('link', { name: 'Créer un compte' })).toHaveAttribute(
      'href',
      '/inscription',
    );
  });

  it('has no axe violations, with and without errors, in both palettes', async () => {
    mockedUseLogin.mockReturnValue(createScreenState());
    const { container, rerender } = render(<LoginView />);
    await expectNoAxeViolationsInBothPalettes(container);

    mockedUseLogin.mockReturnValue(
      createScreenState({
        emailError: 'Ce champ est obligatoire.',
        formError: 'Trop de tentatives, réessayez plus tard.',
      }),
    );
    rerender(<LoginView />);
    await expectNoAxeViolationsInBothPalettes(container);
  });
});
