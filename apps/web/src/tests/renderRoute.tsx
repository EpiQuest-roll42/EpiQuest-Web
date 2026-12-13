import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider, type InitialEntry } from 'react-router';
import { RepositoriesProvider } from '../app/RepositoriesProvider';
import { appRoutes } from '../app/routes';
import type { Repositories } from '../models/repositories/Repositories';
import { createTestQueryClient, createTestRepositories } from './fixtures';

export interface ProvidersOptions extends Partial<Repositories> {
  queryClient?: QueryClient;
}

export function renderWithProviders(
  ui: ReactNode,
  { queryClient = createTestQueryClient(), ...repositories }: ProvidersOptions = {},
) {
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RepositoriesProvider repositories={createTestRepositories(repositories)}>
        {ui}
      </RepositoriesProvider>
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

export function renderRoute(entry: InitialEntry, options: ProvidersOptions = {}) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [entry] });
  return { ...renderWithProviders(<RouterProvider router={router} />, options), router };
}
