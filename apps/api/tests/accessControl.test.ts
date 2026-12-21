import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CAMPAIGN_ROLES } from '../src/campaigns/campaign-role.js';
import { readContract } from '../src/common/contract.js';
import { ALICE, registerAlice, sessionCookie } from './authHelpers.js';
import { CampaignFixtureController, GmFixtureController } from './campaignFixtures.js';
import { fillPath, listRoutes, type RouteInfo, routeName } from './routes.js';
import { createTestContext, type TestApp } from './testApp.js';

const FIXTURES = [CampaignFixtureController, GmFixtureController];

const PUBLIC_ROUTES = [
  'POST /api/v1/auth/login',
  'POST /api/v1/auth/register',
  'POST /api/v1/auth/token',
  'GET /health',
];

const context: TestApp = await createTestContext({ controllers: FIXTURES });
const routes = listRoutes(context.app, FIXTURES);
const protectedRoutes = routes.filter((route) => !route.isPublic);
const campaignRoutes = routes.filter((route) => route.path.includes(':campaignId'));
const contractRoutes = routes.filter((route) => !route.fixture && route.path !== '/health');
const contractPaths = readContract().paths;

function send(app: INestApplication, route: RouteInfo, campaignId: string, cookie?: string) {
  const agent = request(app.getHttpServer()) as unknown as Record<
    string,
    (path: string) => request.Test
  >;
  const call = agent[route.method.toLowerCase()];
  if (call === undefined) {
    throw new Error(`Unsupported method ${route.method}.`);
  }
  const test = call(fillPath(route.path, campaignId));
  return cookie === undefined ? test : test.set('Cookie', cookie);
}

describe('access control on every route', () => {
  const campaignId = randomUUID();
  const cookies = new Map<string, string>();
  let strangerCookie: string;

  beforeAll(async () => {
    const gmCookie = await registerAlice(context.app);
    const player = await request(context.app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'bob@example.org', username: 'Bob', password: ALICE.password });
    const stranger = await request(context.app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'eve@example.org', username: 'Eve', password: ALICE.password });
    const [alice, bob] = context.users.users;
    context.memberships.add(campaignId, alice?.id ?? '', 'gm');
    context.memberships.add(campaignId, bob?.id ?? '', 'player');
    cookies.set('gm', gmCookie);
    cookies.set('player', sessionCookie(player));
    strangerCookie = sessionCookie(stranger);
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('finds the routes of the application', () => {
    expect(routes.map(routeName)).toContain('GET /api/v1/users/me');
    expect(campaignRoutes.length).toBeGreaterThan(0);
  });

  it('has exactly the reviewed public routes', () => {
    expect(routes.filter((route) => route.isPublic).map(routeName)).toEqual(PUBLIC_ROUTES);
  });

  it.each(protectedRoutes.map((route) => [routeName(route), route] as const))(
    '%s answers 401 without a session',
    async (_name, route) => {
      const response = await send(context.app, route, campaignId);

      expect(response.status).toBe(401);
      expect(response.body.type).toBe('/problems/unauthorized');
    },
  );

  it.each(routes.map((route) => [routeName(route), route] as const))(
    '%s declares @CampaignAccess if and only if it is under a campaign',
    (_name, route) => {
      expect(route.campaignRoles !== undefined).toBe(route.path.includes(':campaignId'));
    },
  );

  it.each(campaignRoutes.map((route) => [routeName(route), route] as const))(
    '%s answers 404 to a user who is not a member',
    async (_name, route) => {
      const response = await send(context.app, route, campaignId, strangerCookie);

      expect(response.status).toBe(404);
      expect(response.body.type).toBe('/problems/not-found');
    },
  );

  const refusedRoles = campaignRoutes.flatMap((route) =>
    CAMPAIGN_ROLES.filter((role) => !route.campaignRoles?.includes(role)).map(
      (role) => [`${routeName(route)} as ${role}`, route, role] as const,
    ),
  );

  it.each(refusedRoles)('%s answers 403', async (_name, route, role) => {
    const response = await send(context.app, route, campaignId, cookies.get(role));

    expect(response.status).toBe(403);
    expect(response.body.type).toBe('/problems/forbidden');
  });

  it.each(contractRoutes.map((route) => [routeName(route), route] as const))(
    '%s is described in the contract',
    (_name, route) => {
      const contractPath = route.path.replace(/^\/api\/v1/, '').replace(/:(\w+)/g, '{$1}');
      const operations = contractPaths[contractPath] as Record<string, unknown> | undefined;

      expect(operations?.[route.method.toLowerCase()]).toBeDefined();
    },
  );
});
