import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createMockAuthRepository } from '../models/repositories/mockAuthRepository';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
import {
  createMockUserState,
  MOCK_OTHER_USER,
  MOCK_USER_PASSWORD,
} from '../models/repositories/mockUserState';

describe('mock auth and user repositories', () => {
  it('shares authentication state with the session repository', async () => {
    const state = createMockUserState(null);
    const auth = createMockAuthRepository(state);
    const session = createMockSessionRepository(null, state);

    const user = await auth.register({
      email: 'new-player@example.test',
      username: 'NewPlayer',
      password: 'a-secure-password',
    });
    expect(await session.getCurrentUser()).toEqual(user);

    await auth.logout();
    await expect(session.getCurrentUser()).resolves.toBeNull();
    await expect(
      auth.login({ email: user.email, password: 'wrong-password' }),
    ).rejects.toMatchObject({
      problem: {
        type: '/problems/unauthorized',
        status: 401,
      },
    });
    await expect(auth.login({ email: user.email, password: 'a-secure-password' })).resolves.toEqual(
      user,
    );
  });

  it('updates profile details and requires the current password to change email', async () => {
    const state = createMockUserState();
    const userRepository = createMockUserRepository(state);
    const session = createMockSessionRepository(undefined, state);

    await expect(
      userRepository.updateCurrentUser({ email: 'updated@example.test' }),
    ).rejects.toMatchObject({
      problem: {
        type: '/problems/validation-error',
        status: 400,
        errors: [{ field: 'currentPassword', code: 'password_required' }],
      },
    });

    const updatedUser = await userRepository.updateCurrentUser({
      username: 'UpdatedPlayer',
      email: 'updated@example.test',
      currentPassword: MOCK_USER_PASSWORD,
    });
    expect(updatedUser).toMatchObject({
      username: 'UpdatedPlayer',
      email: 'updated@example.test',
    });
    await expect(session.getCurrentUser()).resolves.toEqual(updatedUser);
  });

  it('changes the password, then requires it to delete the account', async () => {
    const state = createMockUserState();
    const auth = createMockAuthRepository(state);
    const userRepository = createMockUserRepository(state);
    const session = createMockSessionRepository(undefined, state);
    const newPassword = 'another-secure-password';

    await userRepository.changePassword({
      currentPassword: MOCK_USER_PASSWORD,
      newPassword,
    });
    await expect(
      auth.login({ email: 'roleplaymaster@example.test', password: MOCK_USER_PASSWORD }),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      auth.login({ email: 'roleplaymaster@example.test', password: newPassword }),
    ).resolves.toMatchObject({ username: 'RolePlayMaster' });

    await userRepository.deleteAccount({ currentPassword: newPassword });
    await expect(session.getCurrentUser()).resolves.toBeNull();
    await expect(
      userRepository.updateCurrentUser({ username: 'AnotherName' }),
    ).rejects.toMatchObject({
      problem: {
        type: '/problems/unauthorized',
        status: 401,
      },
    });
  });

  it('returns contract-shaped conflicts for duplicate registrations', async () => {
    const auth = createMockAuthRepository();

    await expect(
      auth.register({
        email: 'ROLEPLAYMASTER@example.test',
        username: 'DifferentName',
        password: 'a-secure-password',
      }),
    ).rejects.toMatchObject({
      problem: {
        type: '/problems/conflict',
        status: 409,
        errors: [{ field: 'email', code: 'already_taken' }],
      },
    });
  });

  it('refuses the username of the other demo account, whatever its case, as the API would', async () => {
    const userRepository = createMockUserRepository();

    await expect(
      userRepository.updateCurrentUser({ username: MOCK_OTHER_USER.username.toUpperCase() }),
    ).rejects.toMatchObject({
      problem: {
        type: '/problems/conflict',
        status: 409,
        errors: [{ field: 'username', code: 'already_taken' }],
      },
    });
  });
});
