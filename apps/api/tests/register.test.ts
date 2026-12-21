import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { ALICE, registerAlice, setCookies } from './authHelpers.js';
import { createTestContext, type TestApp } from './testApp.js';

describe('POST /auth/register', () => {
  let context: TestApp | undefined;

  afterEach(async () => {
    await context?.app.close();
    context = undefined;
  });

  async function register(body: unknown) {
    context ??= await createTestContext();
    return request(context.app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(body as object);
  }

  it('creates the account, answers the current user and opens a web session', async () => {
    const response = await register(ALICE);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      username: 'Alice_MJ',
      email: 'alice@example.org',
      createdAt: '2026-12-21T10:00:00.000Z',
    });
    const [cookie] = setCookies(response);
    expect(cookie).toMatch(/^lanterne_session=[\w-]{43};/);
    expect(cookie).toMatch(/; HttpOnly/);
    expect(cookie).toMatch(/; Secure/);
    expect(cookie).toMatch(/; SameSite=Strict/);
    expect(cookie).toMatch(/; Path=\//);
  });

  it('stores an argon2id hash and never the password', async () => {
    await register(ALICE);

    const [user] = context?.users.users ?? [];
    expect(user?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(JSON.stringify(context?.users.users)).not.toContain(ALICE.password);
  });

  it('stores only a hash of the session token', async () => {
    const response = await register(ALICE);
    const token = setCookies(response)[0]?.split(';')[0]?.split('=')[1] ?? '';

    const [session] = context?.sessions.sessions ?? [];
    expect(session?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(session?.tokenHash).not.toBe(token);
  });

  it('refuses a password shorter than 12 characters', async () => {
    const response = await register({ ...ALICE, password: 'Court-11car' });

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(response.body).toMatchObject({
      type: '/problems/validation-error',
      status: 400,
      errors: [{ field: 'password', code: 'too_short', params: { min: 12 } }],
    });
  });

  it('refuses a password longer than 128 characters', async () => {
    const response = await register({ ...ALICE, password: 'a'.repeat(129) });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'password', code: 'too_long', params: { max: 128 } },
    ]);
  });

  it('counts characters, not bytes, like the web form', async () => {
    const response = await register({ ...ALICE, password: '🐉🐉🐉🐉🐉🐉éééééé' });

    expect(response.status).toBe(201);
  });

  it('reports every invalid field at once', async () => {
    const response = await register({ email: 'not-an-email', username: 'Élodie', extra: 1 });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        { field: 'email', code: 'invalid_format' },
        { field: 'username', code: 'invalid_format' },
        { field: 'password', code: 'required' },
        { field: 'extra', code: 'unknown_field' },
      ]),
    );
    expect(response.body.errors).toHaveLength(4);
  });

  it('refuses a body that is not a JSON object', async () => {
    const response = await register(['a', 'list']);

    expect(response.status).toBe(400);
    expect(response.body.detail).toBe('The request body must be a JSON object.');
  });

  it('answers 409 when the email is taken, whatever its case', async () => {
    context = await createTestContext();
    await registerAlice(context.app);

    const response = await register({ ...ALICE, email: 'ALICE@example.org', username: 'Bob' });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      type: '/problems/conflict',
      detail: 'An account with this email already exists.',
      errors: [{ field: 'email', code: 'already_taken' }],
    });
  });

  it('answers 409 when the username is taken, whatever its case', async () => {
    context = await createTestContext();
    await registerAlice(context.app);

    const response = await register({ ...ALICE, email: 'bob@example.org', username: 'alice_mj' });

    expect(response.status).toBe(409);
    expect(response.body.errors).toEqual([{ field: 'username', code: 'already_taken' }]);
  });
});
