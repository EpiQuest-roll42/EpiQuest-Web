import { act, waitFor } from '@testing-library/react';
import type { InitialEntry } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { LoginInput } from '../models/api/schema';
import type { AuthRepository } from '../models/repositories/AuthRepository';
import {
  INVALID_CREDENTIALS_MESSAGE,
  LOGIN_FAILED_MESSAGE,
  TOO_MANY_ATTEMPTS_MESSAGE,
  useLogin,
  type LoginScreenState,
} from '../viewModels/useLogin';
import { useRouteStatusMessage } from '../app/routeStatusHooks';
import { currentUserQueryKey } from '../viewModels/useSession';
import { apiError, signedOutAccount, TEST_USER as user } from './fixtures';
import { renderViewModel } from './renderViewModel';

const TEST_PASSWORD = 'mot-de-passe-de-test';

function renderLogin(
  login: AuthRepository['login'],
  { initialEntry = '/connexion' as InitialEntry } = {},
) {
  return renderViewModel(() => useLogin(), {
    repositories: signedOutAccount({ login }),
    path: '/connexion',
    initialEntry,
  });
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
      throw apiError(400, [{ field: 'email', code: 'invalid_format' }]);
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
      throw apiError(401);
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
      throw apiError(429);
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
      throw apiError(401);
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
      throw apiError(400, [{ field: 'password', code: 'too_long', params: { max: 128 } }]);
    });
    const { result } = renderLogin(login);
    fillIn(result, { email: user.email, password: 'x' });

    act(() => result.current.submit());

    await waitFor(() => expect(result.current.focusRequest).toEqual({ target: 'password' }));
  });

  it.each([401, 429])('asks for the focus on the form error after a %i', async (status) => {
    const login = vi.fn<AuthRepository['login']>(async () => {
      throw apiError(status);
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
      return attempt === 1 ? Promise.reject(apiError(401)) : new Promise(() => {});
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

  it.each([
    ['logout', 'Déconnexion effectuée.'],
    ['account-deleted', 'Compte supprimé.'],
  ])('announces why the session ended (%s)', (signedOut, message) => {
    const { result } = renderViewModel(
      () => ({ login: useLogin(), status: useRouteStatusMessage() }),
      {
        repositories: signedOutAccount({}),
        path: '/connexion',
        initialEntry: { pathname: '/connexion', state: { signedOut } },
      },
    );

    expect(result.current.status).toBe(message);
  });
});
