import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../models/repositories/apiClient';
import { ApiError } from '../models/repositories/ApiError';
import { createHttpAuthRepository } from '../models/repositories/httpAuthRepository';
import {
  createMockAuthRepository,
  MOCK_LOGIN,
  MOCK_MAX_FAILED_LOGINS,
} from '../models/repositories/mockAuthRepository';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import { createSignedOutMockUserState } from '../models/repositories/mockUserState';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const credentials = { email: MOCK_LOGIN.email, password: MOCK_LOGIN.password };

function signedOutVisitor() {
  const state = createSignedOutMockUserState();
  return {
    auth: createMockAuthRepository(state),
    session: createMockSessionRepository(undefined, state),
  };
}

describe('mock auth repository login', () => {
  it('signs in the demo account, which the session then returns as the current user', async () => {
    const { auth, session } = signedOutVisitor();
    await expect(session.getCurrentUser()).resolves.toBeNull();

    await expect(auth.login(credentials)).resolves.toMatchObject({ email: MOCK_LOGIN.email });

    await expect(session.getCurrentUser()).resolves.toMatchObject({ email: MOCK_LOGIN.email });
  });

  it('accepts the e-mail address whatever its case and surrounding spaces', async () => {
    const { auth } = signedOutVisitor();

    await expect(
      auth.login({ ...credentials, email: `  ${MOCK_LOGIN.email.toUpperCase()} ` }),
    ).resolves.toMatchObject({ email: MOCK_LOGIN.email });
  });

  it('answers the same 401 for a wrong password and for an unknown address', async () => {
    const { auth, session } = signedOutVisitor();

    const wrongPassword = await auth
      .login({ ...credentials, password: 'faux' })
      .catch((error: unknown) => error);
    const unknownAddress = await auth
      .login({ ...credentials, email: 'personne@example.test' })
      .catch((error: unknown) => error);

    expect(wrongPassword).toBeInstanceOf(ApiError);
    expect(unknownAddress).toBeInstanceOf(ApiError);
    expect((wrongPassword as ApiError).problem).toEqual((unknownAddress as ApiError).problem);
    expect((wrongPassword as ApiError).problem.status).toBe(401);
    await expect(session.getCurrentUser()).resolves.toBeNull();
  });

  it('never puts the password in the error', async () => {
    const { auth } = signedOutVisitor();

    const error = await auth
      .login({ ...credentials, password: 'mot-de-passe-secret' })
      .catch((caught: unknown) => caught);

    expect(JSON.stringify((error as ApiError).problem)).not.toContain('mot-de-passe-secret');
    expect((error as ApiError).message).not.toContain('mot-de-passe-secret');
  });

  it('answers 400 with a required code for each empty field', async () => {
    const { auth } = signedOutVisitor();

    const error = await auth.login({ email: ' ', password: '' }).catch((caught: unknown) => caught);

    expect((error as ApiError).problem).toMatchObject({
      status: 400,
      errors: [
        { field: 'email', code: 'required' },
        { field: 'password', code: 'required' },
      ],
    });
  });

  it('counts the failed attempts again from zero after a successful login', async () => {
    const { auth } = signedOutVisitor();
    const failJustBelowTheLimit = async () => {
      for (let attempt = 0; attempt < MOCK_MAX_FAILED_LOGINS - 1; attempt += 1) {
        await auth.login({ ...credentials, password: 'faux' }).catch(() => undefined);
      }
    };

    await failJustBelowTheLimit();
    await auth.login(credentials);
    await failJustBelowTheLimit();

    await expect(auth.login(credentials)).resolves.toMatchObject({ email: MOCK_LOGIN.email });
  });

  it('answers 429 after too many failed attempts, even with the right password', async () => {
    const { auth } = signedOutVisitor();
    for (let attempt = 0; attempt < MOCK_MAX_FAILED_LOGINS; attempt += 1) {
      await auth.login({ ...credentials, password: 'faux' }).catch(() => undefined);
    }

    const error = await auth.login(credentials).catch((caught: unknown) => caught);

    expect((error as ApiError).problem.status).toBe(429);
  });

  it('waits for the configured delay before answering, whatever the answer', async () => {
    vi.useFakeTimers();
    const auth = createMockAuthRepository(createSignedOutMockUserState(), { loginDelayMs: 300 });
    let settled = false;
    void auth
      .login({ ...credentials, password: 'faux' })
      .catch(() => undefined)
      .finally(() => {
        settled = true;
      });

    await vi.advanceTimersByTimeAsync(299);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
  });
});

function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  });
}

describe('http auth repository', () => {
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    username: 'RolePlayMaster',
    email: 'roleplaymaster@example.test',
    createdAt: '2026-11-02T18:15:00Z',
  };

  function stubFetch(response: Response) {
    const fetchMock = vi.fn<(request: Request) => Promise<Response>>(async () => response);
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  function createRepository() {
    return createHttpAuthRepository(createApiClient('https://api.example.test'));
  }

  it('posts the credentials to /auth/login and returns the user', async () => {
    const fetchMock = stubFetch(jsonResponse(200, user));

    await expect(
      createRepository().login({ email: user.email, password: 'mot-de-passe-de-test' }),
    ).resolves.toEqual(user);
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.method).toBe('POST');
    expect(request?.url).toBe('https://api.example.test/auth/login');
    await expect(request?.json()).resolves.toEqual({
      email: user.email,
      password: 'mot-de-passe-de-test',
    });
  });

  it('throws an ApiError carrying the problem of a 401', async () => {
    stubFetch(
      jsonResponse(401, { type: '/problems/unauthorized', title: 'Unauthorized', status: 401 }),
    );

    const error = await createRepository()
      .login({ email: user.email, password: 'faux' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).problem.status).toBe(401);
  });

  it('posts the new account to /auth/register and returns the created user', async () => {
    const fetchMock = stubFetch(jsonResponse(201, user));
    const input = { email: user.email, username: user.username, password: 'mot-de-passe-de-test' };

    await expect(createRepository().register(input)).resolves.toEqual(user);
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.method).toBe('POST');
    expect(request?.url).toBe('https://api.example.test/auth/register');
    await expect(request?.json()).resolves.toEqual(input);
  });

  it('throws an ApiError carrying the field of a 409 conflict', async () => {
    stubFetch(
      jsonResponse(409, {
        type: '/problems/conflict',
        title: 'Conflict',
        status: 409,
        errors: [{ field: 'username', code: 'already_taken' }],
      }),
    );

    const error = await createRepository()
      .register({ email: user.email, username: user.username, password: 'mot-de-passe-de-test' })
      .catch((caught: unknown) => caught);

    expect((error as ApiError).problem).toMatchObject({
      status: 409,
      errors: [{ field: 'username', code: 'already_taken' }],
    });
  });

  it('posts to /auth/logout and resolves on a 204', async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));

    await expect(createRepository().logout()).resolves.toBeUndefined();
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.method).toBe('POST');
    expect(request?.url).toBe('https://api.example.test/auth/logout');
  });

  it('throws an ApiError when logging out without a session', async () => {
    stubFetch(
      jsonResponse(401, { type: '/problems/unauthorized', title: 'Unauthorized', status: 401 }),
    );

    await expect(createRepository().logout()).rejects.toBeInstanceOf(ApiError);
  });
});
