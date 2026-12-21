import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ALICE, registerAlice, sessionCookie, setCookies } from './authHelpers.js';
import { createTestContext, type TestApp } from './testApp.js';

describe('logging in', () => {
  let context: TestApp;

  beforeEach(async () => {
    context = await createTestContext();
    await registerAlice(context.app);
  });

  afterEach(async () => {
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());

  describe('POST /auth/login', () => {
    it('opens a web session with a new cookie', async () => {
      const response = await http()
        .post('/api/v1/auth/login')
        .send({ email: ALICE.email, password: ALICE.password });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ username: 'Alice_MJ', email: 'alice@example.org' });
      expect(response.body).not.toHaveProperty('passwordHash');
      expect(sessionCookie(response)).toMatch(/^lanterne_session=/);
    });

    it('accepts the email whatever its case', async () => {
      const response = await http()
        .post('/api/v1/auth/login')
        .send({ email: 'Alice@Example.org', password: ALICE.password });

      expect(response.status).toBe(200);
    });

    it('answers the same 401 for a wrong password and an unknown email', async () => {
      const wrongPassword = await http()
        .post('/api/v1/auth/login')
        .send({ email: ALICE.email, password: 'not-the-password' });
      const unknownEmail = await http()
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@example.org', password: ALICE.password });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPassword.body).toEqual({ ...unknownEmail.body, instance: '/api/v1/auth/login' });
      expect(wrongPassword.body).toMatchObject({
        type: '/problems/unauthorized',
        detail: 'The email or password is incorrect.',
      });
      expect(setCookies(wrongPassword)).toEqual([]);
    });

    it('does not apply the new password rules to the login form', async () => {
      const response = await http()
        .post('/api/v1/auth/login')
        .send({ email: ALICE.email, password: 'short' });

      expect(response.status).toBe(401);
    });
  });

  describe('POST /auth/token', () => {
    it('answers an opaque bearer token that must not be stored', async () => {
      const response = await http()
        .post('/api/v1/auth/token')
        .send({ email: ALICE.email, password: ALICE.password });

      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.body).toEqual({
        accessToken: expect.stringMatching(/^at_[\w-]{43}$/),
        tokenType: 'Bearer',
        expiresIn: 7 * 24 * 60 * 60,
      });
      expect(setCookies(response)).toEqual([]);
    });

    it('answers 401 for wrong credentials', async () => {
      const response = await http()
        .post('/api/v1/auth/token')
        .send({ email: ALICE.email, password: 'not-the-password' });

      expect(response.status).toBe(401);
    });
  });
});
