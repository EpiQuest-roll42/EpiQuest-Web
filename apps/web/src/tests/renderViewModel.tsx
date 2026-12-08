import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { useEffect, type PropsWithChildren } from 'react';
import { MemoryRouter, Route, Routes, useLocation, type InitialEntry } from 'react-router';
import { vi } from 'vitest';
import { RepositoriesProvider } from '../app/RepositoriesProvider';
import { RouteStatusProvider } from '../app/RouteStatusProvider';
import type { Repositories } from '../models/repositories/Repositories';
import { createTestQueryClient, createTestRepositories } from './fixtures';

export interface RenderViewModelOptions {
  repositories?: Partial<Repositories>;
  path?: string;
  initialEntry?: InitialEntry;
}

export function renderViewModel<Result>(
  useViewModel: () => Result,
  { repositories, path = '/', initialEntry = path }: RenderViewModelOptions = {},
) {
  const queryClient = createTestQueryClient();
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const allRepositories = createTestRepositories(repositories);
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
        <RepositoriesProvider repositories={allRepositories}>
          <RouteStatusProvider>
            <MemoryRouter initialEntries={[initialEntry]}>
              <LocationProbe />
              <Routes>
                <Route path={path} element={children} />
                <Route path="*" element={null} />
              </Routes>
            </MemoryRouter>
          </RouteStatusProvider>
        </RepositoriesProvider>
      </QueryClientProvider>
    );
  }

  const rendered = renderHook(useViewModel, { wrapper: Wrapper });
  return { ...rendered, queryClient, invalidate, currentPath: () => visited.at(-1) };
}
