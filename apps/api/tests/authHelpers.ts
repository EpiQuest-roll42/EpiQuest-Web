import type { INestApplication } from '@nestjs/common';
import request, { type Response } from 'supertest';

export const PASSWORD = 'Lanterne-allumee-42';

export const ALICE = {
  email: 'alice@example.org',
  username: 'Alice_MJ',
  password: PASSWORD,
};

export function setCookies(response: Response): string[] {
  const header = response.headers['set-cookie'] as string[] | string | undefined;
  if (header === undefined) {
    return [];
  }
  return Array.isArray(header) ? header : [header];
}

export function sessionCookie(response: Response): string {
  const cookie = setCookies(response).find((value) => value.startsWith('lanterne_session='));
  if (cookie === undefined) {
    throw new Error('No session cookie in the response.');
  }
  return cookie.split(';')[0] ?? '';
}

export async function registerAlice(app: INestApplication): Promise<string> {
  const response = await request(app.getHttpServer()).post('/api/v1/auth/register').send(ALICE);
  if (response.status !== 201) {
    throw new Error(`Registration failed with ${response.status}.`);
  }
  return sessionCookie(response);
}

export async function bearerToken(app: INestApplication): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/auth/token')
    .send({ email: ALICE.email, password: ALICE.password });
  return response.body.accessToken as string;
}

export interface TestUser {
  id: string;
  cookie: string;
}

export async function registerUser(app: INestApplication, username: string): Promise<TestUser> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/auth/register')
    .send({ email: `${username.toLowerCase()}@example.org`, username, password: PASSWORD });
  if (response.status !== 201) {
    throw new Error(`Registration of ${username} failed with ${response.status}.`);
  }
  return { id: response.body.id as string, cookie: sessionCookie(response) };
}
