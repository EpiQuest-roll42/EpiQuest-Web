import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRepositories } from '../app/createRepositories';
import { MOCK_LOGIN, MOCK_LOGIN_DELAY_MS } from '../models/repositories/mockAuthRepository';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('createRepositories environment defaults', () => {
  it('uses mock repositories and an authenticated session when mode variables are empty', async () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_API_MODE', '');
    vi.stubEnv('VITE_MOCK_SESSION', '');

    const repositories = await createRepositories();

    await expect(repositories.session.getCurrentUser()).resolves.toMatchObject({
      username: 'RolePlayMaster',
    });
  });

  it('preserves the explicit anonymous mock-session option with an empty API mode', async () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_API_MODE', '');
    vi.stubEnv('VITE_MOCK_SESSION', 'anonymous');

    const repositories = await createRepositories();

    await expect(repositories.session.getCurrentUser()).resolves.toBeNull();
  });

  it('shares one user state between sign-in and session, so signing in changes the session', async () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_API_MODE', 'mock');
    vi.stubEnv('VITE_MOCK_SESSION', 'anonymous');
    vi.useFakeTimers({ shouldAdvanceTime: true });

    const repositories = await createRepositories();
    const login = repositories.auth.login({
      email: MOCK_LOGIN.email,
      password: MOCK_LOGIN.password,
    });
    await vi.advanceTimersByTimeAsync(MOCK_LOGIN_DELAY_MS);
    await login;

    await expect(repositories.session.getCurrentUser()).resolves.toMatchObject({
      email: MOCK_LOGIN.email,
    });
    vi.useRealTimers();
  });

  it('shares one user state between the user repository and the session, so a new username is the session one', async () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_API_MODE', 'mock');

    const repositories = await createRepositories();
    await repositories.users.updateCurrentUser({ username: 'NouveauPseudo' });

    await expect(repositories.session.getCurrentUser()).resolves.toMatchObject({
      username: 'NouveauPseudo',
    });
  });
});

describe('createRepositories mode selection', () => {
  it('uses the configured HTTP API when mode is http', async () => {
    let requestedUrl: string | undefined;
    let requestedCredentials: RequestCredentials | undefined;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      requestedUrl =
        input instanceof Request ? input.url : input instanceof URL ? input.href : input;
      requestedCredentials = input instanceof Request ? input.credentials : init?.credentials;
      return new Response('', { status: 401 });
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_API_MODE', 'http');
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test/api/v1');

    const repositories = await createRepositories();

    await expect(repositories.session.getCurrentUser()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(requestedUrl).toBe('https://api.example.test/api/v1/users/me');
    expect(requestedCredentials).toBe('include');
  });

  it.each([
    ['', '', 'VITE_API_MODE est obligatoire en production'],
    ['mock', '', 'VITE_API_MODE=mock est réservé au développement'],
    ['http', '', 'VITE_API_BASE_URL est obligatoire en production lorsque VITE_API_MODE=http'],
  ])('rejects unsafe production configuration (mode: %s)', async (mode, baseUrl, message) => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_API_MODE', mode);
    vi.stubEnv('VITE_API_BASE_URL', baseUrl);

    await expect(createRepositories()).rejects.toThrow(message);
  });

  it('rejects unknown API modes and mock session values', async () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_API_MODE', 'other');
    await expect(createRepositories()).rejects.toThrow(
      'VITE_API_MODE doit valoir "mock" ou "http"',
    );

    vi.stubEnv('VITE_API_MODE', 'mock');
    vi.stubEnv('VITE_MOCK_SESSION', 'other');
    await expect(createRepositories()).rejects.toThrow(
      'VITE_MOCK_SESSION doit valoir "authenticated" ou "anonymous"',
    );
  });
});
