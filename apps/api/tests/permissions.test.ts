import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ALICE, registerAlice } from './authHelpers.js';
import { CampaignFixtureController, GmFixtureController } from './campaignFixtures.js';
import { createTestContext, type TestApp } from './testApp.js';

const BOB = { email: 'bob@example.org', username: 'Bob', password: ALICE.password };

describe('campaign permissions', () => {
  let context: TestApp;
  let gmCookie: string;
  let playerCookie: string;
  const campaignId = randomUUID();
  const otherCampaignId = randomUUID();

  beforeEach(async () => {
    context = await createTestContext({
      controllers: [CampaignFixtureController, GmFixtureController],
    });
    gmCookie = await registerAlice(context.app);
    const bob = await request(context.app.getHttpServer()).post('/api/v1/auth/register').send(BOB);
    playerCookie = (bob.headers['set-cookie'] as unknown as string[])[0]?.split(';')[0] ?? '';
    const [alice, bobUser] = context.users.users;
    context.memberships.add(campaignId, alice?.id ?? '', 'gm');
    context.memberships.add(campaignId, bobUser?.id ?? '', 'player');
    context.memberships.add(otherCampaignId, bobUser?.id ?? '', 'gm');
  });

  afterEach(async () => {
    await context.app.close();
  });

  const fixture = (id: string) => `/api/v1/campaigns/${id}/permission-fixture`;
  const http = () => request(context.app.getHttpServer());

  it('lets every member read, and gives the route the role of the session user', async () => {
    const asGm = await http().get(fixture(campaignId)).set('Cookie', gmCookie);
    const asPlayer = await http().get(fixture(campaignId)).set('Cookie', playerCookie);

    expect(asGm.status).toBe(200);
    expect(asGm.body).toEqual({ campaignId, role: 'gm' });
    expect(asPlayer.body).toEqual({ campaignId, role: 'player' });
  });

  it('answers 403 to a player on a route reserved to the game master', async () => {
    const response = await http().delete(fixture(campaignId)).set('Cookie', playerCookie);

    expect(response.status).toBe(403);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(response.body).toMatchObject({
      type: '/problems/forbidden',
      status: 403,
      detail: 'Your role in this campaign does not allow this action.',
    });
  });

  it('answers 403 to the game master on a route reserved to players', async () => {
    const response = await http().post(fixture(campaignId)).set('Cookie', gmCookie).send({});

    expect(response.status).toBe(403);
  });

  it('answers a non-member exactly as if the campaign did not exist', async () => {
    const stranger = await registerStranger();
    const unknownCampaign = randomUUID();

    const member = await http().get(fixture(campaignId)).set('Cookie', stranger);
    const missing = await http().get(fixture(unknownCampaign)).set('Cookie', stranger);

    expect(member.status).toBe(404);
    expect(missing.status).toBe(404);
    expect({ ...member.body, instance: '' }).toEqual({ ...missing.body, instance: '' });
    expect(member.body).toMatchObject({
      type: '/problems/not-found',
      detail: 'Campaign not found.',
    });
  });

  it('does not carry a role from one campaign to another', async () => {
    const response = await http().get(fixture(otherCampaignId)).set('Cookie', gmCookie);

    expect(response.status).toBe(404);
  });

  it('does not let the request body choose whose role is checked', async () => {
    const alice = context.users.users[0];

    const response = await http()
      .delete(fixture(campaignId))
      .set('Cookie', playerCookie)
      .send({ userId: alice?.id });

    expect(response.status).toBe(403);
  });

  it('answers 404 to an identifier that is not a UUID', async () => {
    const response = await http().get(fixture('not-a-uuid')).set('Cookie', gmCookie);

    expect(response.status).toBe(404);
  });

  it('accepts the identifier in capital letters', async () => {
    const response = await http().get(fixture(campaignId.toUpperCase())).set('Cookie', gmCookie);

    expect(response.status).toBe(200);
    expect(response.body.campaignId).toBe(campaignId);
  });

  it('answers 401 before looking at the campaign when there is no session', async () => {
    const response = await http().get(fixture(campaignId));

    expect(response.status).toBe(401);
  });

  it('applies @CampaignAccess set on a whole controller', async () => {
    const path = `/api/v1/campaigns/${campaignId}/gm-fixture`;

    expect((await http().get(path).set('Cookie', gmCookie)).status).toBe(200);
    expect((await http().get(path).set('Cookie', playerCookie)).status).toBe(403);
  });

  async function registerStranger(): Promise<string> {
    const response = await http()
      .post('/api/v1/auth/register')
      .send({ email: 'eve@example.org', username: 'Eve', password: ALICE.password });
    return (response.headers['set-cookie'] as unknown as string[])[0]?.split(';')[0] ?? '';
  }
});
