import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ALICE, bearerToken, registerAlice } from './authHelpers.js';
import { createTestContext, type TestApp } from './testApp.js';

const NEW_PASSWORD = 'Nouvelle-lanterne-2027';

describe('POST /users/me/password', () => {
  let context: TestApp;
  let cookie: string;

  beforeEach(async () => {
    context = await createTestContext();
    cookie = await registerAlice(context.app);
  });

  afterEach(async () => {
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());
  const changePassword = (body: object) =>
    http().post('/api/v1/users/me/password').set('Cookie', cookie).send(body);
  const login = (password: string) =>
    http().post('/api/v1/auth/login').send({ email: ALICE.email, password });

  it('changes the password', async () => {
    const response = await changePassword({
      currentPassword: ALICE.password,
      newPassword: NEW_PASSWORD,
    });

    expect(response.status).toBe(204);
    expect((await login(NEW_PASSWORD)).status).toBe(200);
    expect((await login(ALICE.password)).status).toBe(401);
  });

  it('closes the other sessions and tokens, and keeps the current one', async () => {
    const token = await bearerToken(context.app);
    const otherCookie = (await login(ALICE.password)).headers['set-cookie']?.[0]?.split(';')[0];

    await changePassword({ currentPassword: ALICE.password, newPassword: NEW_PASSWORD });

    const me = () => http().get('/api/v1/users/me');
    expect((await me().set('Cookie', cookie)).status).toBe(200);
    expect((await me().set('Cookie', otherCookie ?? '')).status).toBe(401);
    expect((await me().set('Authorization', `Bearer ${token}`)).status).toBe(401);
  });

  it('answers 400 invalid_credentials when the current password is wrong', async () => {
    const response = await changePassword({
      currentPassword: 'not-the-password',
      newPassword: NEW_PASSWORD,
    });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      type: '/problems/validation-error',
      errors: [{ field: 'currentPassword', code: 'invalid_credentials' }],
    });
    expect((await login(ALICE.password)).status).toBe(200);
  });

  it('applies the password rules to the new password', async () => {
    const response = await changePassword({
      currentPassword: ALICE.password,
      newPassword: 'court',
    });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'newPassword', code: 'too_short', params: { min: 12 } },
    ]);
  });

  it('answers 401 without a session', async () => {
    const response = await http()
      .post('/api/v1/users/me/password')
      .send({ currentPassword: ALICE.password, newPassword: NEW_PASSWORD });

    expect(response.status).toBe(401);
  });
});
