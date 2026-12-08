import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useEffect, type PropsWithChildren } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { RepositoriesProvider } from '../app/RepositoriesProvider';
import type { CurrentUser, LoginInput, Problem } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import { createMockDisplaySessionRepository } from '../models/repositories/mockDisplaySessionRepository';
import { createMockPlayerRollRepository } from '../models/repositories/mockPlayerRollRepository';
import { createMockPlayerSceneRepository } from '../models/repositories/mockPlayerSceneRepository';
import type { AuthRepository } from '../models/repositories/AuthRepository';
import type { Repositories } from '../models/repositories/Repositories';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
import {
  INVALID_CREDENTIALS_MESSAGE,
  LOGIN_FAILED_MESSAGE,
  TOO_MANY_ATTEMPTS_MESSAGE,
  useLogin,
  type LoginScreenState,
} from '../viewModels/useLogin';
import { currentUserQueryKey } from '../viewModels/useSession';

const user: CurrentUser = {
  id: '00000000-0000-4000-8000-000000000001',
  username: 'RolePlayMaster',
  email: 'roleplaymaster@example.test',
  createdAt: '2026-11-02T18:15:00Z',
};

const TEST_PASSWORD = 'mot-de-passe-de-test';

function problem(status: number, errors?: Problem['errors']): Problem {
  return { type: '/problems/test', title: 'Test', status, ...(errors ? { errors } : {}) };
}

function createAccount(login: AuthRepository['login']): Pick<Repositories, 'auth' | 'session'> {
  let currentUser: CurrentUser | null = null;
  return {
    session: { getCurrentUser: async () => currentUser },
    auth: {
      login: async (input) => {
        const signedIn = await login(input);
        currentUser = signedIn;
        return signedIn;
      },
      register: async () => {
        throw new Error('register is not used by the login ViewModel.');
      },
      logout: async () => {
        throw new Error('logout is not used by the login ViewModel.');
      },
    },
  };
}

function renderLogin(
  login: AuthRepository['login'],
  { initialEntry = { pathname: '/connexion' } as { pathname: string; state?: unknown } } = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const repositories = {
    campaigns: createMockCampaignRepository(),
    displaySessions: createMockDisplaySessionRepository(),
    playerRolls: createMockPlayerRollRepository(),
    playerScenes: createMockPlayerSceneRepository(),
    users: createMockUserRepository(),
    ...createAccount(login),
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
              <Route path="/connexion" element={children} />
              <Route path="*" element={null} />
            </Routes>
          </MemoryRouter>
        </RepositoriesProvider>
      </QueryClientProvider>
    );
  }

  const rendered = renderHook(() => useLogin(), { wrapper: Wrapper });
  return { ...rendered, invalidate, currentPath: () => visited.at(-1) };
}

function fillIn(result: { current: LoginScreenState }, input: Partial<LoginInput>) {
  act(() => {
    if (input.email !== undefined) result.current.setEmail(input.email);
    if (input.password !== undefined) result.current.setPassword(input.password);
  });
}

describe('useLogin', () => {
  it('starts with empty fields, no error and no sending', () => {
    const { result } = renderLogin(vi.fn());

    expect(result.current).toMatchObject({
      email: '',
      password: '',
      emailError: null,
      passwordError: null,
      formError: null,
      isSubmitting: false,
    });
  });

  it('flags the empty fields as required and sends nothing', () => {
    const login = vi.fn<AuthRepository['login']>();
    const { result } = renderLogin(login);

    act(() => result.current.submit());

    expect(result.current.emailError).toBe('Ce champ est obligatoire.');
    expect(result.current.passwordError).toBe('Ce champ est obligatoire.');
    expect(login).not.toHaveBeenCalled();
  });

  it('treats an address made of spaces as empty, but never trims the password', async () => {
    const login = vi.fn<AuthRepository['login']>(() => new Promise(() => {}));
    const { result } = renderLogin(login);

    fillIn(result, { email: '   ', password: '  ' });
    act(() => result.current.submit());
    expect(result.current.emailError).toBe('Ce champ est obligatoire.');
    expect(result.current.passwordError).toBeNull();

    fillIn(result, { email: '  roleplaymaster@example.test ' });
    act(() => result.current.submit());
    await waitFor(() => expect(login).toHaveBeenCalledOnce());
    expect(login).toHaveBeenCalledWith({
      email: 'roleplaymaster@example.test',
      password: '  ',
    });
  });

  it('is sending while the repository answers, and ignores a second submit', async () => {
    const login = vi.fn<AuthRepository['login']>(() => new Promise(() => {}));
    const { result } = renderLogin(login);
    fillIn(result, { email: user.email, password: TEST_PASSWORD });

    act(() => result.current.submit());
    await waitFor(() => expect(result.current.isSubmitting).toBe(true));
    act(() => result.current.submit());
    await waitFor(() => expect(login).toHaveBeenCalledOnce());
    await act(async () => {});

    expect(login).toHaveBeenCalledOnce();
  });

  it('shows the 400 field errors under each field', async () => {
    const login = vi.fn<AuthRepository['login']>(async () => {
      throw new ApiError(problem(400, [{ field: 'email', code: 'invalid_format' }]));
    });
    const { result } = renderLogin(login);
    fillIn(result, { email: 'pas-une-adresse', password: 'x' });

    act(() => result.current.submit());

    await waitFor(() => expect(result.current.emailError).toBe('Valeur invalide.'));
    expect(result.current.passwordError).toBeNull();
    expect(result.current.formError).toBeNull();
  });

  it('shows a single message for a 401, which does not say which field is wrong', async () => {
    const login = vi.fn<AuthRepository['login']>(async () => {
      throw new ApiError(problem(401));
    });
    const { result } = renderLogin(login);
    fillIn(result, { email: user.email, password: 'faux' });

    act(() => result.current.submit());

    await waitFor(() => expect(result.current.formError).toBe(INVALID_CREDENTIALS_MESSAGE));
    expect(result.current.emailError).toBeNull();
    expect(result.current.passwordError).toBeNull();
  });

  it('asks to wait after a 429', async () => {
    const login = vi.fn<AuthRepository['login']>(async () => {
      throw new ApiError(problem(429));
    });
    const { result } = renderLogin(login);
    fillIn(result, { email: user.email, password: 'faux' });

    act(() => result.current.submit());

    await waitFor(() => expect(result.current.formError).toBe(TOO_MANY_ATTEMPTS_MESSAGE));
  });

  it('shows a generic message for a network error, without its technical text', async () => {
    const login = vi.fn<AuthRepository['login']>(async () => {
      throw new TypeError('Failed to fetch');
    });
    const { result } = renderLogin(login);
    fillIn(result, { email: user.email, password: TEST_PASSWORD });

    act(() => result.current.submit());

    await waitFor(() => expect(result.current.formError).toBe(LOGIN_FAILED_MESSAGE));
  });

  it('removes the previous API error when a new check fails', async () => {
    const login = vi.fn<AuthRepository['login']>(async () => {
      throw new ApiError(problem(401));
    });
    const { result } = renderLogin(login);
    fillIn(result, { email: user.email, password: 'faux' });
    act(() => result.current.submit());
    await waitFor(() => expect(result.current.formError).toBe(INVALID_CREDENTIALS_MESSAGE));

    fillIn(result, { password: '' });
    act(() => result.current.submit());

    expect(result.current.formError).toBeNull();
    expect(result.current.passwordError).toBe('Ce champ est obligatoire.');
  });

  it('asks for no focus while nothing has failed', () => {
    const { result } = renderLogin(vi.fn());

    expect(result.current.focusRequest).toBeNull();
  });

  it('asks for the focus on the first empty field', () => {
    const { result } = renderLogin(vi.fn());

    act(() => result.current.submit());
    expect(result.current.focusRequest).toEqual({ target: 'email' });

    fillIn(result, { email: user.email });
    act(() => result.current.submit());
    expect(result.current.focusRequest).toEqual({ target: 'password' });
  });

  it('asks again, with a new request, when the same check fails twice', () => {
    const { result } = renderLogin(vi.fn());

    act(() => result.current.submit());
    const first = result.current.focusRequest;
    act(() => result.current.submit());

    expect(result.current.focusRequest).toEqual(first);
    expect(result.current.focusRequest).not.toBe(first);
  });

  it('keeps the same request while the user types, so the focus is not taken back', () => {
    const { result } = renderLogin(vi.fn());
    act(() => result.current.submit());
    const request = result.current.focusRequest;

    fillIn(result, { email: 'r', password: 'p' });

    expect(result.current.focusRequest).toBe(request);
  });

  it('asks for the focus on the field named by a 400', async () => {
    const login = vi.fn<AuthRepository['login']>(async () => {
      throw new ApiError(
        problem(400, [{ field: 'password', code: 'too_long', params: { max: 128 } }]),
      );
    });
    const { result } = renderLogin(login);
    fillIn(result, { email: user.email, password: 'x' });

    act(() => result.current.submit());

    await waitFor(() => expect(result.current.focusRequest).toEqual({ target: 'password' }));
  });

  it.each([401, 429])('asks for the focus on the form error after a %i', async (status) => {
    const login = vi.fn<AuthRepository['login']>(async () => {
      throw new ApiError(problem(status));
    });
    const { result } = renderLogin(login);
    fillIn(result, { email: user.email, password: TEST_PASSWORD });

    act(() => result.current.submit());

    await waitFor(() => expect(result.current.focusRequest).toEqual({ target: 'form' }));
  });

  it('does not ask again for the previous error when a new submit starts', async () => {
    let attempt = 0;
    const login = vi.fn<AuthRepository['login']>(() => {
      attempt += 1;
      return attempt === 1 ? Promise.reject(new ApiError(problem(401))) : new Promise(() => {});
    });
    const { result } = renderLogin(login);
    fillIn(result, { email: user.email, password: TEST_PASSWORD });
    act(() => result.current.submit());
    await waitFor(() => expect(result.current.focusRequest).toEqual({ target: 'form' }));
    const previous = result.current.focusRequest;

    act(() => result.current.submit());

    expect([previous, null]).toContain(result.current.focusRequest);
    await waitFor(() => expect(result.current.focusRequest).toBeNull());
  });

  it('invalidates the session after signing in, then goes to the requested page', async () => {
    const login = vi.fn<AuthRepository['login']>(async () => user);
    const { result, invalidate, currentPath } = renderLogin(login, {
      initialEntry: { pathname: '/connexion', state: { returnTo: '/rejoindre#7KQ2M-9XMAT' } },
    });
    fillIn(result, { email: user.email, password: TEST_PASSWORD });

    act(() => result.current.submit());

    await waitFor(() => expect(currentPath()).toBe('/rejoindre#7KQ2M-9XMAT'));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: currentUserQueryKey });
  });
});
