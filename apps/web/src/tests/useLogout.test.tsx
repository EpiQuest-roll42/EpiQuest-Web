import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AuthRepository } from '../models/repositories/AuthRepository';
import { createMockAuthRepository } from '../models/repositories/mockAuthRepository';
import { campaignListQueryKey } from '../viewModels/useCampaignList';
import { SIGN_OUT_MESSAGES, signOutMessageFrom } from '../viewModels/useEndSession';
import { LOGOUT_FAILED_MESSAGE, useLogout } from '../viewModels/useLogout';
import { currentUserQueryKey, signOutReasonQueryKey } from '../viewModels/useSession';
import { apiError, TEST_USER } from './fixtures';
import { renderViewModel } from './renderViewModel';

function renderLogout(logout: AuthRepository['logout']) {
  const signOut = vi.fn(logout);
  const rendered = renderViewModel(() => useLogout(), {
    repositories: { auth: { ...createMockAuthRepository(), logout: signOut } },
    path: '/parametres',
  });
  rendered.queryClient.setQueryData(currentUserQueryKey, TEST_USER);
  rendered.queryClient.setQueryData([...campaignListQueryKey, 'all'], { items: [] });
  return { ...rendered, signOut };
}

describe('useLogout', () => {
  it('closes the session with its reason and forgets the cached data', async () => {
    const { result, signOut, queryClient } = renderLogout(async () => {});

    act(() => result.current.logout());

    await waitFor(() => expect(queryClient.getQueryData(signOutReasonQueryKey)).toBe('logout'));
    expect(signOut).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(currentUserQueryKey)).toBeNull();
    expect(queryClient.getQueryData([...campaignListQueryKey, 'all'])).toBeUndefined();
  });

  it('treats a session that was already closed (401) as signed out', async () => {
    const { result, queryClient } = renderLogout(async () => {
      throw apiError(401);
    });

    act(() => result.current.logout());

    await waitFor(() => expect(queryClient.getQueryData(currentUserQueryKey)).toBeNull());
    expect(queryClient.getQueryData(signOutReasonQueryKey)).toBe('logout');
  });

  it('stays on the page with a message when the request fails', async () => {
    const { result, currentPath, queryClient } = renderLogout(async () => {
      throw new TypeError('Failed to fetch');
    });

    act(() => result.current.logout());

    await waitFor(() => expect(result.current.error).toBe(LOGOUT_FAILED_MESSAGE));
    expect(currentPath()).toBe('/parametres');
    expect(queryClient.getQueryData(currentUserQueryKey)).toEqual(TEST_USER);
  });

  it('sends a single request while it is signing out', async () => {
    const { result, signOut } = renderLogout(() => new Promise(() => {}));

    act(() => result.current.logout());
    await waitFor(() => expect(result.current.isLoggingOut).toBe(true));
    act(() => result.current.logout());

    expect(signOut).toHaveBeenCalledOnce();
  });
});

describe('signOutMessageFrom', () => {
  it('reads why the session ended from the state of the login page', () => {
    expect(signOutMessageFrom({ signedOut: 'logout' })).toBe(SIGN_OUT_MESSAGES.logout);
    expect(signOutMessageFrom({ signedOut: 'account-deleted' })).toBe('Compte supprimé.');
  });

  it.each([null, undefined, 'logout', {}, { signedOut: 'autre' }, { returnTo: '/profil' }])(
    'says nothing for %j',
    (state) => {
      expect(signOutMessageFrom(state)).toBe('');
    },
  );
});
