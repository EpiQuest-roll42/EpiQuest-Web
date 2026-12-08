import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../models/repositories/apiClient';
import { ApiError } from '../models/repositories/ApiError';
import { createHttpUserRepository } from '../models/repositories/httpUserRepository';

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  });
}

function stubFetch(response: Response) {
  const fetchMock = vi.fn<(request: Request) => Promise<Response>>(async () => response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function createRepository() {
  return createHttpUserRepository(createApiClient('https://api.example.test'));
}

async function rejectionOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('The promise was expected to reject.');
    },
    (error: unknown) => error,
  );
}

const updatedUser = {
  id: '00000000-0000-4000-8000-000000000001',
  username: 'NouveauPseudo',
  email: 'roleplaymaster@example.test',
  createdAt: '2026-10-02T18:15:00Z',
};

describe('http user repository', () => {
  it('patches /users/me with the input and returns the updated user', async () => {
    const fetchMock = stubFetch(jsonResponse(200, updatedUser));

    await expect(
      createRepository().updateCurrentUser({ username: 'NouveauPseudo' }),
    ).resolves.toEqual(updatedUser);
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.method).toBe('PATCH');
    expect(request?.url).toBe('https://api.example.test/users/me');
    await expect(request?.json()).resolves.toEqual({ username: 'NouveauPseudo' });
  });

  it('throws an ApiError carrying the field errors of a 409', async () => {
    stubFetch(
      jsonResponse(409, {
        type: '/problems/conflict',
        title: 'Conflict',
        status: 409,
        errors: [{ field: 'username', code: 'already_taken' }],
      }),
    );

    const error = await rejectionOf(
      createRepository().updateCurrentUser({ username: 'CapitaineAzur' }),
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).problem).toMatchObject({
      status: 409,
      errors: [{ field: 'username', code: 'already_taken' }],
    });
  });

  it('posts the passwords to /users/me/password and resolves on 204', async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));
    const input = {
      currentPassword: 'ancien-mot-de-passe',
      newPassword: 'un-nouveau-mot-de-passe',
    };

    await expect(createRepository().changePassword(input)).resolves.toBeUndefined();
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.method).toBe('POST');
    expect(request?.url).toBe('https://api.example.test/users/me/password');
    await expect(request?.json()).resolves.toEqual(input);
  });

  it('posts the current password to /users/me/deletion and resolves on 204', async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));

    await expect(
      createRepository().deleteAccount({ currentPassword: 'mot-de-passe-actuel' }),
    ).resolves.toBeUndefined();
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.method).toBe('POST');
    expect(request?.url).toBe('https://api.example.test/users/me/deletion');
  });

  it('throws an ApiError when the account deletion is refused', async () => {
    stubFetch(
      jsonResponse(400, {
        type: '/problems/validation-error',
        title: 'Bad Request',
        status: 400,
        errors: [{ field: 'currentPassword', code: 'invalid_credentials' }],
      }),
    );

    const error = await rejectionOf(
      createRepository().deleteAccount({ currentPassword: 'faux-mot-de-passe' }),
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).problem.status).toBe(400);
  });
});
