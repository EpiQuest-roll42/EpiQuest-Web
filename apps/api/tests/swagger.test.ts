import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readContract } from '../src/common/contract.js';
import { createTestApp } from './testApp.js';

describe('Swagger on /api/docs', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the interactive documentation', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs/');

    expect(response.status).toBe(200);
    expect(response.text).toContain('swagger-ui');
  });

  it('describes exactly the reviewed contract', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs-json');
    const contract = readContract();

    expect(response.status).toBe(200);
    expect(response.body.info).toEqual(contract.info);
    expect(Object.keys(response.body.paths)).toEqual(Object.keys(contract.paths));
    expect(response.body.paths['/auth/register']).toBeDefined();
  });
});
