import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useRouteStatusMessage } from '../app/routeStatusHooks';
import type { CurrentUser, UpdateUserInput } from '../models/api/schema';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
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
import { apiError, TEST_USER as user } from './fixtures';
import { renderViewModel } from './renderViewModel';

type UpdateCurrentUser = UserRepository['updateCurrentUser'];

function renderProfile(
  updateCurrentUser: UpdateCurrentUser = async (input: UpdateUserInput) => ({
    ...user,
    ...input,
  }),
) {
  const getCurrentUser = vi.fn(async () => user);
  const update = vi.fn(updateCurrentUser);
  const rendered = renderViewModel(
    () => ({ profile: useProfile(), status: useRouteStatusMessage() }),
    {
      repositories: {
        session: { getCurrentUser },
        users: { ...createMockUserRepository(), updateCurrentUser: update },
      },
    },
  );
  return { ...rendered, getCurrentUser, update };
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
    act(() => result.current.profile.saveUsername());

    await waitFor(() => expect(result.current.status).toBe(USERNAME_SAVED_MESSAGE));
    expect(update).toHaveBeenCalledExactlyOnceWith({ username: 'NouveauPseudo' });
    expect(result.current.profile.username).toBe('NouveauPseudo');
  });

  it('puts the returned user in the session cache without reading the session again', async () => {
    const { result, queryClient, getCurrentUser } = await renderLoadedProfile();

    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.saveUsername());

    await waitFor(() => expect(result.current.profile.user?.username).toBe('NouveauPseudo'));
    expect(queryClient.getQueryData<CurrentUser>(currentUserQueryKey)?.username).toBe(
      'NouveauPseudo',
    );
    expect(getCurrentUser).toHaveBeenCalledOnce();
  });

  it('invalidates the campaign list, which shows the game master username', async () => {
    const { result, invalidate } = await renderLoadedProfile();

    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.saveUsername());

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: campaignListQueryKey }),
    );
  });

  it('clears the announcement as soon as the username is edited again', async () => {
    const { result } = await renderLoadedProfile();
    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.saveUsername());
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
    act(() => result.current.profile.saveUsername());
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
    act(() => result.current.profile.saveUsername());

    expect(result.current.profile.usernameError).toBe(message);
    expect(result.current.profile.focusRequest).toEqual({ target: 'username' });
    expect(update).not.toHaveBeenCalled();
  });

  it('sends nothing when the username did not change, and says so', async () => {
    const { result, update } = await renderLoadedProfile();

    act(() => result.current.profile.setUsername(' RolePlayMaster '));
    act(() => result.current.profile.saveUsername());

    expect(update).not.toHaveBeenCalled();
    expect(result.current.status).toBe(USERNAME_UNCHANGED_MESSAGE);
    expect(result.current.profile.username).toBe('RolePlayMaster');
  });

  it('shows a 409 already_taken under the field and focuses it', async () => {
    const { result } = await renderLoadedProfile(async () => {
      throw apiError(409, [{ field: 'username', code: 'already_taken' }]);
    });

    act(() => result.current.profile.setUsername('CapitaineAzur'));
    act(() => result.current.profile.saveUsername());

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
      throw apiError(400, [{ field: 'username', code: 'invalid_format' }]);
    });

    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.saveUsername());

    await waitFor(() => expect(result.current.profile.usernameError).toBe('Valeur invalide.'));
    expect(result.current.profile.formError).toBeNull();
  });

  it.each([
    [429, TOO_MANY_ATTEMPTS_MESSAGE],
    [500, PROFILE_SAVE_FAILED_MESSAGE],
  ])('shows a %i in the form message, which takes the focus', async (status, message) => {
    const { result } = await renderLoadedProfile(async () => {
      throw apiError(status);
    });

    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.saveUsername());

    await waitFor(() => expect(result.current.profile.formError).toBe(message));
    expect(result.current.profile.usernameError).toBeNull();
    expect(result.current.profile.focusRequest).toEqual({ target: 'form' });
  });

  it('shows the generic message when the network fails', async () => {
    const { result } = await renderLoadedProfile(async () => {
      throw new TypeError('Failed to fetch');
    });

    act(() => result.current.profile.setUsername('NouveauPseudo'));
    act(() => result.current.profile.saveUsername());

    await waitFor(() => expect(result.current.profile.formError).toBe(PROFILE_SAVE_FAILED_MESSAGE));
  });
});
