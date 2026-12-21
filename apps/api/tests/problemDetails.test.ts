import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestApp, FailingController } from './testApp.js';

describe('errors as problem details (RFC 9457)', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('answers an unknown route with a 404 problem', async () => {
    app = await createTestApp();

    const response = await request(app.getHttpServer()).get('/api/v1/nothing-here');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(response.body).toMatchObject({
      type: '/problems/not-found',
      title: 'Not Found',
      status: 404,
      instance: '/api/v1/nothing-here',
    });
  });

  it('explains an unexpected error in development', async () => {
    app = await createTestApp({ controllers: [FailingController] });

    const response = await request(app.getHttpServer()).get('/api/v1/failing');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 500,
      detail: 'Connection pool exhausted',
      instance: '/api/v1/failing',
    });
  });

  it('hides the cause of an unexpected error in production', async () => {
    app = await createTestApp({ controllers: [FailingController], production: true });

    const response = await request(app.getHttpServer()).get('/api/v1/failing');

    expect(response.status).toBe(500);
    expect(response.body).not.toHaveProperty('detail');
    expect(JSON.stringify(response.body)).not.toContain('pool');
  });
});
