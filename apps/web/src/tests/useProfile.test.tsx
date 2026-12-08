import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RepositoriesProvider } from '../app/RepositoriesProvider';
import { RouteStatusProvider } from '../app/RouteStatusProvider';
import { useRouteStatusMessage } from '../app/routeStatusHooks';
import type { CurrentUser, Problem, UpdateUserInput } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { createMockAuthRepository } from '../models/repositories/mockAuthRepository';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import { createMockDisplaySessionRepository } from '../models/repositories/mockDisplaySessionRepository';
import { createMockPlayerRollRepository } from '../models/repositories/mockPlayerRollRepository';
import { createMockPlayerSceneRepository } from '../models/repositories/mockPlayerSceneRepository';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
import type { Repositories } from '../models/repositories/Repositories';
import type { UserRepository } from '../models/repositories/UserRepository';
import { campaignListQueryKey } from '../viewModels/useCampaignList';
import {
  PROFILE_SAVE_FAILED_MESSAGE,
  TOO_MANY_ATTEMPTS_MESSAGE,
  USERNAME_SAVED_MESSAGE,
  USERNAME_UNCHANGED_MESSAGE,
  useProfile,
} from '../viewModels/useProfile';
import { currentUserQueryKey } from '../viewModels/useSession';
import { USERNAME_FORMAT_MESSAGE } from '../viewModels/usernameRules';

const user: CurrentUser = {
  id: '00000000-0000-4000-8000-000000000001',
  username: 'RolePlayMaster',
  email: 'roleplaymaster@example.test',
  createdAt: '2026-10-02T18:15:00Z',
};

function problem(status: number, errors?: Problem['errors']): Problem {
  return { type: '/problems/test', title: 'Test', status, ...(errors ? { errors } : {}) };
}

type UpdateCurrentUser = UserRepository['updateCurrentUser'];

function renderProfile(
  updateCurrentUser: UpdateCurrentUser = async (input: UpdateUserInput) => ({
    ...user,
    ...input,
  }),
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const getCurrentUser = vi.fn(async () => user);
  const update = vi.fn(updateCurrentUser);
  const repositories: Repositories = {
    auth: createMockAuthRepository(),
    campaigns: createMockCampaignRepository(),
    displaySessions: createMockDisplaySessionRepository(),
    playerRolls: createMockPlayerRollRepository(),
    playerScenes: createMockPlayerSceneRepository(),
    session: { getCurrentUser },
    users: { ...createMockUserRepository(), updateCurrentUser: update },
  };

  function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>
        <RepositoriesProvider repositories={repositories}>
          <RouteStatusProvider>{children}</RouteStatusProvider>
        </RepositoriesProvider>
      </QueryClientProvider>
    );
  }

  const rendered = renderHook(() => ({ profile: useProfile(), status: useRouteStatusMessage() }), {
    wrapper: Wrapper,
  });
  return { ...rendered, queryClient, invalidate, getCurrentUser, update };
}

async function renderLoadedProfile(updateCurrentUser?: UpdateCurrentUser) {
  const rendered = renderProfile(updateCurrentUser);
  await waitFor(() => expect(rendered.result.current.profile.user).toEqual(user));
  return rendered;
}

describe('useProfile', () => {
  it('reads the profile from the session and prefills the username', async () => {
    const { result } = await renderLoadedProfile();

    expect(result.current.profile.username).toBe('RolePlayMaster');
    expect(result.current.profile.usernameError).toBeNull();
    expect(result.current.profile.formError).toBeNull();
    expect(result.current.status).toBe('');
  });

  it('saves the trimmed username, then announces it', async () => {
    const { result, update } = await renderLoadedProfile();

    act(() => result.current.profile.setUsername('  NouveauPseudo  '));
    act(() => result.current.profile.save());

    await waitFor(() => expect(result.current.status).toBe(USERNAME_SAVED_MESSAGE));
    expect(update).toHaveBeenCalledExactlyOnceWith({ username: 'NouveauPseudo' });
    expect(result.current.profile.username).toBe('NouveauPseudo');
  });

  it('puts the returned user in the session cache without reading the session again', async () => {
    const { result, queryClient, getCurrentUser } = await renderLoadedProfile();

    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.save());

    await waitFor(() => expect(result.current.profile.user?.username).toBe('NouveauPseudo'));
    expect(queryClient.getQueryData<CurrentUser>(currentUserQueryKey)?.username).toBe(
      'NouveauPseudo',
    );
    expect(getCurrentUser).toHaveBeenCalledOnce();
  });

  it('invalidates the campaign list, which shows the game master username', async () => {
    const { result, invalidate } = await renderLoadedProfile();

    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.save());

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: campaignListQueryKey }),
    );
  });

  it('clears the announcement as soon as the username is edited again', async () => {
    const { result } = await renderLoadedProfile();
    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.save());
    await waitFor(() => expect(result.current.status).toBe(USERNAME_SAVED_MESSAGE));

    act(() => result.current.profile.setUsername('AutrePseudo'));

    expect(result.current.status).toBe('');
  });

  it('keeps what is typed while the username is being saved', async () => {
    let finish: (savedUser: CurrentUser) => void = () => undefined;
    const { result } = await renderLoadedProfile(
      () =>
        new Promise<CurrentUser>((resolve) => {
          finish = resolve;
        }),
    );
    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.save());
    await waitFor(() => expect(result.current.profile.isSaving).toBe(true));

    act(() => result.current.profile.setUsername('NouveauPseudo2'));
    await act(async () => finish({ ...user, username: 'NouveauPseudo' }));

    await waitFor(() => expect(result.current.profile.isSaving).toBe(false));
    expect(result.current.profile.username).toBe('NouveauPseudo2');
  });

  it.each([
    ['', 'Ce champ est obligatoire.'],
    ['Ki', 'Au moins 3 caractères.'],
    ['Kilián', USERNAME_FORMAT_MESSAGE],
  ])('refuses %j before sending it and focuses the field', async (username, message) => {
    const { result, update } = await renderLoadedProfile();

    act(() => result.current.profile.setUsername(username));
    act(() => result.current.profile.save());

    expect(result.current.profile.usernameError).toBe(message);
    expect(result.current.profile.focusRequest).toEqual({ target: 'username' });
    expect(update).not.toHaveBeenCalled();
  });

  it('sends nothing when the username did not change, and says so', async () => {
    const { result, update } = await renderLoadedProfile();

    act(() => result.current.profile.setUsername(' RolePlayMaster '));
    act(() => result.current.profile.save());

    expect(update).not.toHaveBeenCalled();
    expect(result.current.status).toBe(USERNAME_UNCHANGED_MESSAGE);
    expect(result.current.profile.username).toBe('RolePlayMaster');
  });

  it('shows a 409 already_taken under the field and focuses it', async () => {
    const { result } = await renderLoadedProfile(async () => {
      throw new ApiError(problem(409, [{ field: 'username', code: 'already_taken' }]));
    });

    act(() => result.current.profile.setUsername('CapitaineAzur'));
    act(() => result.current.profile.save());

    await waitFor(() =>
      expect(result.current.profile.usernameError).toBe('Ce pseudo est déjà utilisé.'),
    );
    expect(result.current.profile.formError).toBeNull();
    expect(result.current.profile.focusRequest).toEqual({ target: 'username' });
    expect(result.current.profile.username).toBe('CapitaineAzur');
    expect(result.current.status).toBe('');
  });

  it('shows a 400 field error under the field', async () => {
    const { result } = await renderLoadedProfile(async () => {
      throw new ApiError(problem(400, [{ field: 'username', code: 'invalid_format' }]));
    });

    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.save());

    await waitFor(() => expect(result.current.profile.usernameError).toBe('Valeur invalide.'));
    expect(result.current.profile.formError).toBeNull();
  });

  it.each([
    [429, TOO_MANY_ATTEMPTS_MESSAGE],
    [500, PROFILE_SAVE_FAILED_MESSAGE],
  ])('shows a %i in the form message, which takes the focus', async (status, message) => {
    const { result } = await renderLoadedProfile(async () => {
      throw new ApiError(problem(status));
    });

    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.save());

    await waitFor(() => expect(result.current.profile.formError).toBe(message));
    expect(result.current.profile.usernameError).toBeNull();
    expect(result.current.profile.focusRequest).toEqual({ target: 'form' });
  });

  it('shows the generic message when the network fails', async () => {
    const { result } = await renderLoadedProfile(async () => {
      throw new TypeError('Failed to fetch');
    });

    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.save());

    await waitFor(() => expect(result.current.profile.formError).toBe(PROFILE_SAVE_FAILED_MESSAGE));
  });
});
