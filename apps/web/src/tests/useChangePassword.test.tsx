import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useRouteStatusMessage } from '../app/routeStatusHooks';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
import type { UserRepository } from '../models/repositories/UserRepository';
import { TOO_MANY_ATTEMPTS_MESSAGE } from '../viewModels/formErrors';
import {
  PASSWORD_CHANGED_MESSAGE,
  useChangePassword,
  type ChangePasswordState,
} from '../viewModels/useChangePassword';
import { apiError } from './fixtures';
import { renderViewModel } from './renderViewModel';

const NEW_PASSWORD = 'Nouveau-mot-de-passe-1';

function renderChangePassword(changePassword: UserRepository['changePassword'] = async () => {}) {
  const change = vi.fn(changePassword);
  const rendered = renderViewModel(
    () => ({ password: useChangePassword(), status: useRouteStatusMessage() }),
    { repositories: { users: { ...createMockUserRepository(), changePassword: change } } },
  );
  return { ...rendered, change };
}

function fillIn(
  result: { current: { password: ChangePasswordState } },
  currentPassword: string,
  newPassword: string,
) {
  act(() => {
    result.current.password.setCurrentPassword(currentPassword);
    result.current.password.setNewPassword(newPassword);
  });
}

describe('useChangePassword', () => {
  it('checks both fields before sending, with the length rules of the contract', () => {
    const { result, change } = renderChangePassword();

    fillIn(result, '', 'trop-court!');
    act(() => result.current.password.save());

    expect(result.current.password.currentPasswordError).toBe('Ce champ est obligatoire.');
    expect(result.current.password.newPasswordError).toBe('Au moins 12 caractères.');
    expect(result.current.password.focusRequest).toEqual({ target: 'currentPassword' });
    expect(change).not.toHaveBeenCalled();
  });

  it('sends both passwords as typed, then empties the fields and announces it', async () => {
    const { result, change } = renderChangePassword();
    fillIn(result, ' ancien ', NEW_PASSWORD);

    act(() => result.current.password.save());

    await waitFor(() => expect(result.current.status).toBe(PASSWORD_CHANGED_MESSAGE));
    expect(change).toHaveBeenCalledExactlyOnceWith({
      currentPassword: ' ancien ',
      newPassword: NEW_PASSWORD,
    });
    expect(result.current.password.currentPassword).toBe('');
    expect(result.current.password.newPassword).toBe('');
  });

  it('clears the announcement as soon as the user types again', async () => {
    const { result } = renderChangePassword();
    fillIn(result, 'ancien', NEW_PASSWORD);
    act(() => result.current.password.save());
    await waitFor(() => expect(result.current.status).toBe(PASSWORD_CHANGED_MESSAGE));

    act(() => result.current.password.setCurrentPassword('a'));

    expect(result.current.status).toBe('');
  });

  it('shows a wrong current password under its field', async () => {
    const { result } = renderChangePassword(async () => {
      throw apiError(400, [{ field: 'currentPassword', code: 'invalid_credentials' }]);
    });
    fillIn(result, 'faux', NEW_PASSWORD);

    act(() => result.current.password.save());

    await waitFor(() =>
      expect(result.current.password.currentPasswordError).toBe('Mot de passe incorrect.'),
    );
    expect(result.current.password.focusRequest).toEqual({ target: 'currentPassword' });
    expect(result.current.password.newPassword).toBe(NEW_PASSWORD);
  });

  it('asks to wait after a 429', async () => {
    const { result } = renderChangePassword(async () => {
      throw apiError(429);
    });
    fillIn(result, 'ancien', NEW_PASSWORD);

    act(() => result.current.password.save());

    await waitFor(() => expect(result.current.password.formError).toBe(TOO_MANY_ATTEMPTS_MESSAGE));
  });
});
