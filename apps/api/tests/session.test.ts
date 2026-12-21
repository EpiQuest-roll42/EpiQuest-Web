import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bearerToken, registerAlice, setCookies } from './authHelpers.js';
import { createTestContext, type TestApp } from './testApp.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe('sessions', () => {
  let context: TestApp;
  let cookie: string;

  beforeEach(async () => {
    context = await createTestContext();
    cookie = await registerAlice(context.app);
  });

  afterEach(async () => {
    await context.app.close();
  });

  const me = () => request(context.app.getHttpServer()).get('/api/v1/users/me');

  describe('GET /users/me', () => {
    it('answers 401 without a session', async () => {
      const response = await me();

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({
        type: '/problems/unauthorized',
        detail: 'Authentication is required.',
      });
    });

    it('answers the current user with the session cookie', async () => {
      const response = await me().set('Cookie', cookie);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ username: 'Alice_MJ', email: 'alice@example.org' });
    });

    it('answers the current user with a bearer token', async () => {
      const token = await bearerToken(context.app);

      const response = await me().set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
    });

    it('refuses an unknown cookie and clears it', async () => {
      const response = await me().set('Cookie', 'lanterne_session=forged');

      expect(response.status).toBe(401);
      expect(setCookies(response)[0]).toMatch(/^lanterne_session=; Max-Age=0;/);
    });

    it('refuses a bearer token sent as a cookie, and a cookie sent as a bearer token', async () => {
      const token = await bearerToken(context.app);
      const cookieValue = cookie.split('=')[1] ?? '';

      expect((await me().set('Cookie', `lanterne_session=${token}`)).status).toBe(401);
      expect((await me().set('Authorization', `Bearer ${cookieValue}`)).status).toBe(401);
    });

    it('refuses a malformed authorization header', async () => {
      const response = await me()
        .set('Authorization', 'Basic YWxpY2U6c2VjcmV0')
        .set('Cookie', cookie);

      expect(response.status).toBe(401);
    });
  });

  describe('expiry', () => {
    it('expires after 7 days without activity', async () => {
      context.clock.advance(7 * DAY);

      expect((await me().set('Cookie', cookie)).status).toBe(401);
      expect(context.sessions.sessions).toHaveLength(0);
    });

    it('stays open while it is used', async () => {
      for (let day = 0; day < 4; day += 1) {
        context.clock.advance(6 * DAY);
        expect((await me().set('Cookie', cookie)).status).toBe(200);
      }
    });

    it('expires after 30 days, even when used every day', async () => {
      for (let day = 1; day < 30; day += 1) {
        context.clock.advance(DAY);
        expect((await me().set('Cookie', cookie)).status).toBe(200);
      }
      context.clock.advance(DAY);

      expect((await me().set('Cookie', cookie)).status).toBe(401);
    });

    it('records activity at most once an hour', async () => {
      const [session] = context.sessions.sessions;
      const openedAt = session?.lastUsedAt;

      context.clock.advance(HOUR - 1);
      await me().set('Cookie', cookie);
      expect(context.sessions.sessions[0]?.lastUsedAt).toEqual(openedAt);

      context.clock.advance(1);
      await me().set('Cookie', cookie);
      expect(context.sessions.sessions[0]?.lastUsedAt).toEqual(context.clock.now());
    });

    it('removes the expired sessions of the user at the next login', async () => {
      context.clock.advance(8 * DAY);

      await bearerToken(context.app);

      expect(context.sessions.sessions).toHaveLength(1);
      expect(context.sessions.sessions[0]?.kind).toBe('bearer');
    });
  });

  describe('POST /auth/logout', () => {
    it('closes the web session and clears the cookie', async () => {
      const response = await request(context.app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Cookie', cookie);

      expect(response.status).toBe(204);
      expect(setCookies(response)[0]).toMatch(
        /^lanterne_session=; Max-Age=0; Path=\/; Expires=.*; HttpOnly; Secure; SameSite=Strict$/,
      );
      expect((await me().set('Cookie', cookie)).status).toBe(401);
    });

    it('invalidates the bearer token and keeps the other sessions', async () => {
      const token = await bearerToken(context.app);

      const response = await request(context.app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(204);
      expect(setCookies(response)).toEqual([]);
      expect((await me().set('Authorization', `Bearer ${token}`)).status).toBe(401);
      expect((await me().set('Cookie', cookie)).status).toBe(200);
    });

    it('answers 401 without a session', async () => {
      const response = await request(context.app.getHttpServer()).post('/api/v1/auth/logout');

      expect(response.status).toBe(401);
    });
  });
});
