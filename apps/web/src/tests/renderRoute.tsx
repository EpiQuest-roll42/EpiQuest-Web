import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider, type InitialEntry } from 'react-router';
import { RepositoriesProvider } from '../app/RepositoriesProvider';
import { ThemePreferenceStorageProvider } from '../app/ThemePreferenceStorageProvider';
import { appRoutes } from '../app/routes';
import {
  createThemePreferenceStorage,
  type ThemePreference,
  type ThemePreferenceStorage,
} from '../models/preferences/themePreferenceStorage';
import type { Repositories } from '../models/repositories/Repositories';
import { createTestQueryClient, createTestRepositories } from './fixtures';
import { createMemoryStorage } from './storageFixtures';

export interface ProvidersOptions extends Partial<Repositories> {
  queryClient?: QueryClient;
  themePreferenceStorage?: ThemePreferenceStorage;
  initialThemePreference?: ThemePreference | null;
}

export function renderWithProviders(
  ui: ReactNode,
  {
    queryClient = createTestQueryClient(),
    themePreferenceStorage = createThemePreferenceStorage(() => createMemoryStorage()),
    initialThemePreference = themePreferenceStorage.read(),
    ...repositories
  }: ProvidersOptions = {},
) {
  const view = render(
    <QueryClientProvider client={queryClient}>
      <ThemePreferenceStorageProvider
        storage={themePreferenceStorage}
        initialPreference={initialThemePreference}
      >
        <RepositoriesProvider repositories={createTestRepositories(repositories)}>
          {ui}
        </RepositoriesProvider>
      </ThemePreferenceStorageProvider>
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

export function renderRoute(entry: InitialEntry, options: ProvidersOptions = {}) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [entry] });
  return { ...renderWithProviders(<RouterProvider router={router} />, options), router };
}
