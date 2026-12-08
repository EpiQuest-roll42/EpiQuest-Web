import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { RepositoriesProvider } from '../app/RepositoriesProvider';
import { ThemePreferenceStorageProvider } from '../app/ThemePreferenceStorageProvider';
import { appRoutes } from '../app/routes';
import { createThemePreferenceStorage } from '../models/preferences/themePreferenceStorage';
import { createMockAuthRepository } from '../models/repositories/mockAuthRepository';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import { createMockDisplaySessionRepository } from '../models/repositories/mockDisplaySessionRepository';
import { createMockPlayerRollRepository } from '../models/repositories/mockPlayerRollRepository';
import { createMockPlayerSceneRepository } from '../models/repositories/mockPlayerSceneRepository';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import type { Repositories } from '../models/repositories/Repositories';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
import { createMemoryStorage } from './storageFixtures';

export function renderRoute(
  path: string,
  {
    session,
    auth,
    displaySessions,
    playerRolls,
    playerScenes,
  }: {
    session?: Repositories['session'];
    auth?: Repositories['auth'];
    displaySessions?: Repositories['displaySessions'];
    playerRolls?: Repositories['playerRolls'];
    playerScenes?: Repositories['playerScenes'];
  } = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  const repositories: Repositories = {
    auth: auth ?? createMockAuthRepository(),
    campaigns: createMockCampaignRepository(),
    displaySessions: displaySessions ?? createMockDisplaySessionRepository(),
    playerRolls: playerRolls ?? createMockPlayerRollRepository(),
    playerScenes: playerScenes ?? createMockPlayerSceneRepository(),
    users: createMockUserRepository(),
    session: session ?? createMockSessionRepository(),
  };
  const view = render(
    <QueryClientProvider client={queryClient}>
      <ThemePreferenceStorageProvider
        storage={createThemePreferenceStorage(() => createMemoryStorage())}
        initialPreference={null}
      >
        <RepositoriesProvider repositories={repositories}>
          <RouterProvider router={router} />
        </RepositoriesProvider>
      </ThemePreferenceStorageProvider>
    </QueryClientProvider>,
  );
  return { ...view, router };
}
