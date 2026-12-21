import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { ALICE, registerAlice } from './authHelpers.js';
import { createTestContext, type TestApp } from './testApp.js';

const WRONG = { email: ALICE.email, password: 'not-the-password' };

describe('rate limiting', () => {
  let context: TestApp | undefined;

  afterEach(async () => {
    await context?.app.close();
    context = undefined;
  });

  it('blocks a 21st login attempt within 15 minutes with a 429 problem', async () => {
    context = await createTestContext();
    const http = () => request(context?.app.getHttpServer());
    for (let attempt = 0; attempt < 20; attempt += 1) {
      expect((await http().post('/api/v1/auth/login').send(WRONG)).status).toBe(401);
    }

    const response = await http()
      .post('/api/v1/auth/login')
      .send({ email: ALICE.email, password: ALICE.password });

    expect(response.status).toBe(429);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(response.body).toMatchObject({ type: '/problems/too-many-requests', status: 429 });
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('counts the web and the mobile login together', async () => {
    context = await createTestContext();
    const http = () => request(context?.app.getHttpServer());
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await http().post('/api/v1/auth/login').send(WRONG);
      await http().post('/api/v1/auth/token').send(WRONG);
    }

    expect((await http().post('/api/v1/auth/token').send(WRONG)).status).toBe(429);
  });

  it('limits registrations to 10 an hour', async () => {
    context = await createTestContext();
    const http = () => request(context?.app.getHttpServer());
    for (let index = 0; index < 10; index += 1) {
      const response = await http()
        .post('/api/v1/auth/register')
        .send({ ...ALICE, email: `user${index}@example.org`, username: `user_${index}` });
      expect(response.status).toBe(201);
    }

    const response = await http().post('/api/v1/auth/register').send(ALICE);

    expect(response.status).toBe(429);
  });

  it('tells clients apart behind the proxy when TRUST_PROXY is set', async () => {
    context = await createTestContext({ trustProxy: 1 });
    await registerAlice(context.app);
    const http = () => request(context?.app.getHttpServer());
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await http().post('/api/v1/auth/login').set('X-Forwarded-For', '203.0.113.1').send(WRONG);
    }

    const blocked = await http()
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '203.0.113.1')
      .send(WRONG);
    const other = await http()
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '203.0.113.2')
      .send({ email: ALICE.email, password: ALICE.password });

    expect(blocked.status).toBe(429);
    expect(other.status).toBe(200);
  });

  it('ignores X-Forwarded-For without TRUST_PROXY, so a client cannot dodge the limit', async () => {
    context = await createTestContext();
    const http = () => request(context?.app.getHttpServer());
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await http()
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', `203.0.113.${attempt}`)
        .send(WRONG);
    }

    const response = await http()
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '198.51.100.7')
      .send(WRONG);

    expect(response.status).toBe(429);
  });
});
