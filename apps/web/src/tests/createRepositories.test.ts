import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRepositories } from '../app/createRepositories';

afterEach(() => {
  vi.unstubAllEnvs();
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
});
