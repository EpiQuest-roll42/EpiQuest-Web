import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../models/repositories/apiClient';
import { createHttpSessionRepository } from '../models/repositories/httpSessionRepository';
import { ApiError } from '../models/repositories/ApiError';
import {
  createMockSessionRepository,
  MOCK_LOGIN,
  MOCK_MAX_FAILED_LOGINS,
} from '../models/repositories/mockSessionRepository';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('session repositories', () => {
  it('returns the current user from the mock repository', async () => {
    const repository = createMockSessionRepository();

    await expect(repository.getCurrentUser()).resolves.toMatchObject({
      username: 'RolePlayMaster',
    });
  });

  it('can simulate an unauthenticated mock session', async () => {
    const repository = createMockSessionRepository(null);

    await expect(repository.getCurrentUser()).resolves.toBeNull();
  });

  it('treats an API 401 as an unauthenticated session', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            type: '/problems/unauthorized',
            title: 'Unauthorized',
            status: 401,
          }),
          {
            status: 401,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const repository = createHttpSessionRepository(createApiClient('https://api.example.test'));

    await expect(repository.getCurrentUser()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});

describe('mock session repository login', () => {
  const credentials = { email: MOCK_LOGIN.email, password: MOCK_LOGIN.password };

  it('signs in the demo account, then returns it as the current user', async () => {
    const repository = createMockSessionRepository(null, undefined, { loginDelayMs: 0 });

    await expect(repository.login(credentials)).resolves.toMatchObject({
      email: MOCK_LOGIN.email,
    });
    await expect(repository.getCurrentUser()).resolves.toMatchObject({
      email: MOCK_LOGIN.email,
    });
  });

  it('accepts the e-mail address whatever its case and surrounding spaces', async () => {
    const repository = createMockSessionRepository(null, undefined, { loginDelayMs: 0 });

    await expect(
      repository.login({ ...credentials, email: `  ${MOCK_LOGIN.email.toUpperCase()} ` }),
    ).resolves.toMatchObject({ email: MOCK_LOGIN.email });
  });

  it('answers the same 401 for a wrong password and for an unknown address', async () => {
    const repository = createMockSessionRepository(null, undefined, { loginDelayMs: 0 });

    const wrongPassword = await repository
      .login({ ...credentials, password: 'faux' })
      .catch((error: unknown) => error);
    const unknownAddress = await repository
      .login({ ...credentials, email: 'personne@example.test' })
      .catch((error: unknown) => error);

    expect(wrongPassword).toBeInstanceOf(ApiError);
    expect(unknownAddress).toBeInstanceOf(ApiError);
    expect((wrongPassword as ApiError).problem).toEqual((unknownAddress as ApiError).problem);
    expect((wrongPassword as ApiError).problem.status).toBe(401);
    await expect(repository.getCurrentUser()).resolves.toBeNull();
  });

  it('never puts the password in the error', async () => {
    const repository = createMockSessionRepository(null, undefined, { loginDelayMs: 0 });

    const error = await repository
      .login({ ...credentials, password: 'mot-de-passe-secret' })
      .catch((caught: unknown) => caught);

    expect(JSON.stringify((error as ApiError).problem)).not.toContain('mot-de-passe-secret');
    expect((error as ApiError).message).not.toContain('mot-de-passe-secret');
  });

  it('answers 400 with a required code for each empty field', async () => {
    const repository = createMockSessionRepository(null, undefined, { loginDelayMs: 0 });

    const error = await repository
      .login({ email: ' ', password: '' })
      .catch((caught: unknown) => caught);

    expect((error as ApiError).problem).toMatchObject({
      status: 400,
      errors: [
        { field: 'email', code: 'required' },
        { field: 'password', code: 'required' },
      ],
    });
  });

  it('counts the failed attempts again from zero after a successful login', async () => {
    const repository = createMockSessionRepository(null, undefined, { loginDelayMs: 0 });
    const failJustBelowTheLimit = async () => {
      for (let attempt = 0; attempt < MOCK_MAX_FAILED_LOGINS - 1; attempt += 1) {
        await repository.login({ ...credentials, password: 'faux' }).catch(() => undefined);
      }
    };

    await failJustBelowTheLimit();
    await repository.login(credentials);
    await failJustBelowTheLimit();

    await expect(repository.login(credentials)).resolves.toMatchObject({
      email: MOCK_LOGIN.email,
    });
  });

  it('answers 429 after too many failed attempts, even with the right password', async () => {
    const repository = createMockSessionRepository(null, undefined, { loginDelayMs: 0 });
    for (let attempt = 0; attempt < MOCK_MAX_FAILED_LOGINS; attempt += 1) {
      await repository.login({ ...credentials, password: 'faux' }).catch(() => undefined);
    }

    const error = await repository.login(credentials).catch((caught: unknown) => caught);

    expect((error as ApiError).problem.status).toBe(429);
  });
});

describe('http session repository login', () => {
  it('posts the credentials to /auth/login and returns the user', async () => {
    const user = {
      id: '00000000-0000-4000-8000-000000000001',
      username: 'RolePlayMaster',
      email: 'roleplaymaster@example.test',
      createdAt: '2026-11-02T18:15:00Z',
    };
    const fetchMock = vi.fn<(request: Request) => Promise<Response>>(
      async () =>
        new Response(JSON.stringify(user), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const repository = createHttpSessionRepository(createApiClient('https://api.example.test'));

    await expect(
      repository.login({ email: user.email, password: 'mot-de-passe-de-test' }),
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
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ type: '/problems/unauthorized', title: 'Unauthorized', status: 401 }),
            { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
          ),
      ),
    );
    const repository = createHttpSessionRepository(createApiClient('https://api.example.test'));

    const error = await repository
      .login({ email: 'roleplaymaster@example.test', password: 'faux' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).problem.status).toBe(401);
  });
});
