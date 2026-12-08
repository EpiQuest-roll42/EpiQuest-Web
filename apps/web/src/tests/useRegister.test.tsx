import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useEffect, type PropsWithChildren } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { RepositoriesProvider } from '../app/RepositoriesProvider';
import type { CurrentUser, Problem, RegisterInput } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import type { AuthRepository } from '../models/repositories/AuthRepository';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import { createMockDisplaySessionRepository } from '../models/repositories/mockDisplaySessionRepository';
import { createMockPlayerRollRepository } from '../models/repositories/mockPlayerRollRepository';
import { createMockPlayerSceneRepository } from '../models/repositories/mockPlayerSceneRepository';
import type { Repositories } from '../models/repositories/Repositories';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
import {
  USERNAME_FORMAT_MESSAGE,
  PASSWORDS_DIFFER_MESSAGE,
  REGISTER_FAILED_MESSAGE,
  TOO_MANY_ATTEMPTS_MESSAGE,
  useRegister,
  type RegisterScreenState,
} from '../viewModels/useRegister';
import { currentUserQueryKey } from '../viewModels/useSession';

const user: CurrentUser = {
  id: '00000000-0000-4000-8000-000000000002',
  username: 'NouvelleRecrue',
  email: 'recrue@example.test',
  createdAt: '2026-12-01T10:00:00Z',
};

const VALID_INPUT: RegisterInput = {
  username: user.username,
  email: user.email,
  password: 'mot-de-passe-de-test',
};

type RegisterForm = RegisterInput & { confirmPassword: string };

const VALID_FORM: RegisterForm = { ...VALID_INPUT, confirmPassword: VALID_INPUT.password };

function problem(status: number, errors?: Problem['errors']): Problem {
  return { type: '/problems/test', title: 'Test', status, ...(errors ? { errors } : {}) };
}

function createAccount(
  register: AuthRepository['register'],
): Pick<Repositories, 'auth' | 'session'> {
  let currentUser: CurrentUser | null = null;
  return {
    session: { getCurrentUser: async () => currentUser },
    auth: {
      register: async (input) => {
        const created = await register(input);
        currentUser = created;
        return created;
      },
      login: async () => {
        throw new Error('login is not used by the register ViewModel.');
      },
      logout: async () => {
        throw new Error('logout is not used by the register ViewModel.');
      },
    },
  };
}

function renderRegister(
  register: AuthRepository['register'],
  { initialEntry = { pathname: '/inscription' } as { pathname: string; state?: unknown } } = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const repositories = {
    campaigns: createMockCampaignRepository(),
    displaySessions: createMockDisplaySessionRepository(),
    playerRolls: createMockPlayerRollRepository(),
    playerScenes: createMockPlayerSceneRepository(),
    users: createMockUserRepository(),
    ...createAccount(register),
  };
  const visited: string[] = [];

  function LocationProbe() {
    const location = useLocation();
    useEffect(() => {
      visited.push(`${location.pathname}${location.hash}`);
    }, [location]);
    return null;
  }

  function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>
        <RepositoriesProvider repositories={repositories}>
          <MemoryRouter initialEntries={[initialEntry]}>
            <LocationProbe />
            <Routes>
              <Route path="/inscription" element={children} />
              <Route path="*" element={null} />
            </Routes>
          </MemoryRouter>
        </RepositoriesProvider>
      </QueryClientProvider>
    );
  }

  const rendered = renderHook(() => useRegister(), { wrapper: Wrapper });
  return { ...rendered, invalidate, currentPath: () => visited.at(-1) };
}

function fillIn(result: { current: RegisterScreenState }, input: Partial<RegisterForm>) {
  act(() => {
    if (input.username !== undefined) result.current.setUsername(input.username);
    if (input.email !== undefined) result.current.setEmail(input.email);
    if (input.password !== undefined) result.current.setPassword(input.password);
    if (input.confirmPassword !== undefined) {
      result.current.setConfirmPassword(input.confirmPassword);
    }
  });
}

describe('useRegister', () => {
  it('starts with empty fields, no error and no sending', () => {
    const { result } = renderRegister(vi.fn());

    expect(result.current).toMatchObject({
      username: '',
      email: '',
      password: '',
      usernameError: null,
      emailError: null,
      passwordError: null,
      formError: null,
      isSubmitting: false,
      focusRequest: null,
    });
  });

  it('flags the three empty fields as required, puts the focus on the pseudo, and sends nothing', () => {
    const register = vi.fn<AuthRepository['register']>();
    const { result } = renderRegister(register);

    act(() => result.current.submit());

    expect(result.current.usernameError).toBe('Ce champ est obligatoire.');
    expect(result.current.emailError).toBe('Ce champ est obligatoire.');
    expect(result.current.passwordError).toBe('Ce champ est obligatoire.');
    expect(result.current.confirmPasswordError).toBe('Ce champ est obligatoire.');
    expect(result.current.focusRequest).toEqual({ target: 'username' });
    expect(register).not.toHaveBeenCalled();
  });

  it.each(['Aël_99', 'Arwen du Nord', 'arwen-du-nord'])(
    'refuses the pseudo %s, outside the format of the contract, before sending',
    (username) => {
      const register = vi.fn<AuthRepository['register']>();
      const { result } = renderRegister(register);

      fillIn(result, { ...VALID_FORM, username });
      act(() => result.current.submit());

      expect(result.current.usernameError).toBe(USERNAME_FORMAT_MESSAGE);
      expect(result.current.focusRequest).toEqual({ target: 'username' });
      expect(register).not.toHaveBeenCalled();
    },
  );

  it('accepts a pseudo with letters, digits and underscores, and checks its length first', async () => {
    const register = vi.fn<AuthRepository['register']>(() => new Promise(() => {}));
    const { result } = renderRegister(register);

    fillIn(result, { ...VALID_FORM, username: 'é' });
    act(() => result.current.submit());
    expect(result.current.usernameError).toBe('Au moins 3 caractères.');

    fillIn(result, { username: 'Arwen_du_Nord2' });
    act(() => result.current.submit());
    expect(result.current.usernameError).toBeNull();
    await waitFor(() => expect(register).toHaveBeenCalledOnce());
  });

  it('checks the lengths of the contract before sending', () => {
    const register = vi.fn<AuthRepository['register']>();
    const { result } = renderRegister(register);

    fillIn(result, { username: 'ab', email: user.email, password: 'court' });
    act(() => result.current.submit());
    expect(result.current.usernameError).toBe('Au moins 3 caractères.');
    expect(result.current.passwordError).toBe('Au moins 12 caractères.');

    fillIn(result, { username: 'a'.repeat(21), password: 'p'.repeat(129) });
    act(() => result.current.submit());
    expect(result.current.usernameError).toBe('Au plus 20 caractères.');
    expect(result.current.passwordError).toBe('Au plus 128 caractères.');
    expect(register).not.toHaveBeenCalled();
  });

  it('counts the password length in characters, as the contract does', async () => {
    const register = vi.fn<AuthRepository['register']>(() => new Promise(() => {}));
    const { result } = renderRegister(register);

    fillIn(result, { username: user.username, email: user.email, password: '🐉'.repeat(6) });
    act(() => result.current.submit());
    expect(result.current.passwordError).toBe('Au moins 12 caractères.');

    fillIn(result, { password: '🐉'.repeat(128), confirmPassword: '🐉'.repeat(128) });
    act(() => result.current.submit());
    expect(result.current.passwordError).toBeNull();
    await waitFor(() => expect(register).toHaveBeenCalledOnce());
  });

  it('trims the pseudo and the address, but never the password', async () => {
    const register = vi.fn<AuthRepository['register']>(() => new Promise(() => {}));
    const { result } = renderRegister(register);

    fillIn(result, {
      username: `  ${user.username} `,
      email: ` ${user.email}  `,
      password: '  avec des espaces ',
      confirmPassword: '  avec des espaces ',
    });
    act(() => result.current.submit());

    await waitFor(() => expect(register).toHaveBeenCalledOnce());
    expect(register).toHaveBeenCalledWith({
      username: user.username,
      email: user.email,
      password: '  avec des espaces ',
    });
  });

  it('is sending while the repository answers, and ignores a second submit', async () => {
    const register = vi.fn<AuthRepository['register']>(() => new Promise(() => {}));
    const { result } = renderRegister(register);
    fillIn(result, VALID_FORM);

    act(() => result.current.submit());
    await waitFor(() => expect(result.current.isSubmitting).toBe(true));
    act(() => result.current.submit());
    await waitFor(() => expect(register).toHaveBeenCalledOnce());
    await act(async () => {});

    expect(register).toHaveBeenCalledOnce();
  });

  it('refuses two different passwords, with the focus on the confirmation, and sends nothing', () => {
    const register = vi.fn<AuthRepository['register']>();
    const { result } = renderRegister(register);

    fillIn(result, { ...VALID_FORM, confirmPassword: `${VALID_FORM.password}!` });
    act(() => result.current.submit());

    expect(result.current.confirmPasswordError).toBe(PASSWORDS_DIFFER_MESSAGE);
    expect(result.current.passwordError).toBeNull();
    expect(result.current.focusRequest).toEqual({ target: 'confirmPassword' });
    expect(register).not.toHaveBeenCalled();
  });

  it('keeps each password field to itself: typing one never fills the other', () => {
    const { result } = renderRegister(vi.fn());

    fillIn(result, { password: 'premier-mot-de-passe' });
    expect(result.current.confirmPassword).toBe('');

    fillIn(result, { confirmPassword: 'second' });
    expect(result.current.password).toBe('premier-mot-de-passe');
  });

  it('never sends the confirmation to the API', async () => {
    const register = vi.fn<AuthRepository['register']>(() => new Promise(() => {}));
    const { result } = renderRegister(register);
    fillIn(result, VALID_FORM);

    act(() => result.current.submit());

    await waitFor(() => expect(register).toHaveBeenCalledOnce());
    expect(register.mock.calls[0]?.[0]).not.toHaveProperty('confirmPassword');
  });

  it('updates the strength gauge while the password is typed', () => {
    const { result } = renderRegister(vi.fn());
    expect(result.current.passwordStrength).toMatchObject({ level: 0, label: null });

    fillIn(result, { password: 'motdepasse12' });
    expect(result.current.passwordStrength).toMatchObject({ level: 2, label: 'Moyen' });

    fillIn(result, { password: 'MotDePasse12!' });
    expect(result.current.passwordStrength).toMatchObject({ level: 4, label: 'Très robuste' });
  });

  it('lets a long password without uppercase, digit or symbol through, as the API does', async () => {
    const register = vi.fn<AuthRepository['register']>(() => new Promise(() => {}));
    const { result } = renderRegister(register);
    const passphrase = 'une longue phrase de passe';

    fillIn(result, { ...VALID_FORM, password: passphrase, confirmPassword: passphrase });
    act(() => result.current.submit());

    expect(result.current.passwordError).toBeNull();
    await waitFor(() => expect(register).toHaveBeenCalledOnce());
  });

  it('shows a 400 under the field it names', async () => {
    const register = vi.fn<AuthRepository['register']>(async () => {
      throw new ApiError(problem(400, [{ field: 'email', code: 'invalid_format' }]));
    });
    const { result } = renderRegister(register);
    fillIn(result, VALID_FORM);

    act(() => result.current.submit());

    await waitFor(() => expect(result.current.emailError).toBe('Valeur invalide.'));
    expect(result.current.formError).toBeNull();
    expect(result.current.focusRequest).toEqual({ target: 'email' });
  });

  it.each([
    ['username', 'Ce pseudo est déjà utilisé.'],
    ['email', 'Cette adresse e-mail est déjà utilisée.'],
  ] as const)('shows a 409 already_taken under the %s field', async (field, message) => {
    const register = vi.fn<AuthRepository['register']>(async () => {
      throw new ApiError(problem(409, [{ field, code: 'already_taken' }]));
    });
    const { result } = renderRegister(register);
    fillIn(result, VALID_FORM);

    act(() => result.current.submit());

    await waitFor(() => expect(result.current[`${field}Error`]).toBe(message));
    expect(result.current.formError).toBeNull();
    expect(result.current.focusRequest).toEqual({ target: field });
  });

  it('puts the focus on the pseudo when the pseudo and the address are both taken', async () => {
    const register = vi.fn<AuthRepository['register']>(async () => {
      throw new ApiError(
        problem(409, [
          { field: 'email', code: 'already_taken' },
          { field: 'username', code: 'already_taken' },
        ]),
      );
    });
    const { result } = renderRegister(register);
    fillIn(result, VALID_FORM);

    act(() => result.current.submit());

    await waitFor(() => expect(result.current.focusRequest).toEqual({ target: 'username' }));
  });

  it('asks to wait after a 429, with the focus on the form message', async () => {
    const register = vi.fn<AuthRepository['register']>(async () => {
      throw new ApiError(problem(429));
    });
    const { result } = renderRegister(register);
    fillIn(result, VALID_FORM);

    act(() => result.current.submit());

    await waitFor(() => expect(result.current.formError).toBe(TOO_MANY_ATTEMPTS_MESSAGE));
    expect(result.current.focusRequest).toEqual({ target: 'form' });
  });

  it('shows a generic message for a network error, without its technical text', async () => {
    const register = vi.fn<AuthRepository['register']>(async () => {
      throw new TypeError('Failed to fetch');
    });
    const { result } = renderRegister(register);
    fillIn(result, VALID_FORM);

    act(() => result.current.submit());

    await waitFor(() => expect(result.current.formError).toBe(REGISTER_FAILED_MESSAGE));
  });

  it('removes the previous API error when a new check fails', async () => {
    const register = vi.fn<AuthRepository['register']>(async () => {
      throw new ApiError(problem(429));
    });
    const { result } = renderRegister(register);
    fillIn(result, VALID_FORM);
    act(() => result.current.submit());
    await waitFor(() => expect(result.current.formError).toBe(TOO_MANY_ATTEMPTS_MESSAGE));

    fillIn(result, { password: '' });
    act(() => result.current.submit());

    expect(result.current.formError).toBeNull();
    expect(result.current.passwordError).toBe('Ce champ est obligatoire.');
    expect(result.current.focusRequest).toEqual({ target: 'password' });
  });

  it('invalidates the session after creating the account, then goes to the requested page', async () => {
    const register = vi.fn<AuthRepository['register']>(async () => user);
    const { result, invalidate, currentPath } = renderRegister(register, {
      initialEntry: { pathname: '/inscription', state: { returnTo: '/rejoindre#7KQ2M-9XMAT' } },
    });
    fillIn(result, VALID_FORM);

    act(() => result.current.submit());

    await waitFor(() => expect(currentPath()).toBe('/rejoindre#7KQ2M-9XMAT'));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: currentUserQueryKey });
  });

  it('goes to the campaign list when no page was requested', async () => {
    const register = vi.fn<AuthRepository['register']>(async () => user);
    const { result, currentPath } = renderRegister(register);
    fillIn(result, VALID_FORM);

    act(() => result.current.submit());

    await waitFor(() => expect(currentPath()).toBe('/campagnes'));
  });
});
