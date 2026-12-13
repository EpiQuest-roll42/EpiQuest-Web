import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
import type { UserRepository } from '../models/repositories/UserRepository';
import { DELETE_FAILED_MESSAGE, useDeleteAccount } from '../viewModels/useDeleteAccount';
import { currentUserQueryKey, signOutReasonQueryKey } from '../viewModels/useSession';
import { apiError, TEST_USER } from './fixtures';
import { renderViewModel } from './renderViewModel';

function renderDeleteAccount(deleteAccount: UserRepository['deleteAccount'] = async () => {}) {
  const remove = vi.fn(deleteAccount);
  const rendered = renderViewModel(() => useDeleteAccount(), {
    repositories: { users: { ...createMockUserRepository(), deleteAccount: remove } },
    path: '/parametres',
  });
  rendered.queryClient.setQueryData(currentUserQueryKey, TEST_USER);
  return { ...rendered, remove };
}

describe('useDeleteAccount', () => {
  it('asks for the current password in the dialog before deleting anything', () => {
    const { result, remove } = renderDeleteAccount();

    act(() => result.current.open());
    act(() => result.current.deleteAccount());

    expect(result.current.isOpen).toBe(true);
    expect(result.current.currentPasswordError).toBe('Ce champ est obligatoire.');
    expect(result.current.focusRequest).toEqual({ target: 'currentPassword' });
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes the account, then closes the session with its reason', async () => {
    const { result, remove, queryClient } = renderDeleteAccount();
    act(() => result.current.open());
    act(() => result.current.setCurrentPassword('mot-de-passe'));

    act(() => result.current.deleteAccount());

    await waitFor(() =>
      expect(queryClient.getQueryData(signOutReasonQueryKey)).toBe('account-deleted'),
    );
    expect(result.current.isOpen).toBe(false);
    expect(remove).toHaveBeenCalledExactlyOnceWith({ currentPassword: 'mot-de-passe' });
    expect(queryClient.getQueryData(currentUserQueryKey)).toBeNull();
  });

  it('keeps the dialog open with the error under the field after a wrong password', async () => {
    const { result, queryClient } = renderDeleteAccount(async () => {
      throw apiError(400, [{ field: 'currentPassword', code: 'invalid_credentials' }]);
    });
    act(() => result.current.open());
    act(() => result.current.setCurrentPassword('faux'));

    act(() => result.current.deleteAccount());

    await waitFor(() =>
      expect(result.current.currentPasswordError).toBe('Mot de passe incorrect.'),
    );
    expect(result.current.isOpen).toBe(true);
    expect(queryClient.getQueryData(currentUserQueryKey)).toEqual(TEST_USER);
  });

  it('shows a message for the dialog when the request fails', async () => {
    const { result } = renderDeleteAccount(async () => {
      throw new TypeError('Failed to fetch');
    });
    act(() => result.current.open());
    act(() => result.current.setCurrentPassword('mot-de-passe'));

    act(() => result.current.deleteAccount());

    await waitFor(() => expect(result.current.formError).toBe(DELETE_FAILED_MESSAGE));
    expect(result.current.focusRequest).toEqual({ target: 'form' });
  });

  it('can be cancelled, but not while it is deleting', async () => {
    const { result } = renderDeleteAccount(() => new Promise(() => {}));
    act(() => result.current.open());
    act(() => result.current.close());
    expect(result.current.isOpen).toBe(false);

    act(() => result.current.open());
    act(() => result.current.setCurrentPassword('mot-de-passe'));
    act(() => result.current.deleteAccount());
    await waitFor(() => expect(result.current.isDeleting).toBe(true));
    act(() => result.current.close());

    expect(result.current.isOpen).toBe(true);
  });
});
