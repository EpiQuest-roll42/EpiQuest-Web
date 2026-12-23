import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerUser, type TestUser } from './authHelpers.js';
import { expectContractShape } from './contractShape.js';
import { createTestContext, TEST_WEB_URL, type TestApp } from './testApp.js';

const CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/;
const MINUTE = 60 * 1000;

describe('campaigns', () => {
  let context: TestApp;
  let alice: TestUser;
  let bob: TestUser;

  beforeEach(async () => {
    context = await createTestContext();
    alice = await registerUser(context.app, 'Alice');
    bob = await registerUser(context.app, 'Bob');
  });

  afterEach(async () => {
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());

  async function createCampaign(user: TestUser, name = 'La Mine perdue') {
    const response = await http()
      .post('/api/v1/campaigns')
      .set('Cookie', user.cookie)
      .send({ name, description: 'Pour débuter.' });
    expect(response.status).toBe(201);
    return response.body as { id: string; invitation: { code: string } };
  }

  async function join(user: TestUser, code: string, characterId?: string) {
    return http()
      .post('/api/v1/campaigns/join')
      .set('Cookie', user.cookie)
      .send(characterId === undefined ? { code } : { code, characterId });
  }

  describe('POST /campaigns', () => {
    it('creates the campaign with its creator as game master and an invitation', async () => {
      const response = await http()
        .post('/api/v1/campaigns')
        .set('Cookie', alice.cookie)
        .send({ name: '  La Mine perdue  ', description: 'Pour débuter.' });

      expect(response.status).toBe(201);
      expectContractShape(response.body, 'CampaignGmView');
      expect(response.body).toMatchObject({
        viewerRole: 'gm',
        name: 'La Mine perdue',
        description: 'Pour débuter.',
        gm: { id: alice.id, username: 'Alice' },
        playerCount: 0,
      });
      const { code, url } = response.body.invitation;
      expect(code).toMatch(CODE_PATTERN);
      expect(url).toBe(`${TEST_WEB_URL}/rejoindre#${code}`);
    });

    it('checks the length of the name once its spaces are removed', async () => {
      const response = await http()
        .post('/api/v1/campaigns')
        .set('Cookie', alice.cookie)
        .send({ name: '   ab   ' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toEqual([
        { field: 'name', code: 'too_short', params: { min: 3 } },
      ]);
    });

    it('refuses a description longer than 2000 characters and unknown fields', async () => {
      const response = await http()
        .post('/api/v1/campaigns')
        .set('Cookie', alice.cookie)
        .send({ name: 'La Mine perdue', description: 'a'.repeat(2001), gmId: bob.id });

      expect(response.status).toBe(400);
      expect(response.body.errors).toEqual(
        expect.arrayContaining([
          { field: 'description', code: 'too_long', params: { max: 2000 } },
          { field: 'gmId', code: 'unknown_field' },
        ]),
      );
    });

    it('draws another invitation code when the first one is already taken', async () => {
      context.campaigns.takenInvitationCodes = 2;

      const response = await http()
        .post('/api/v1/campaigns')
        .set('Cookie', alice.cookie)
        .send({ name: 'La Mine perdue' });

      expect(response.status).toBe(201);
    });

    it('gives every campaign a different invitation code', async () => {
      const codes = new Set<string>();
      for (let index = 0; index < 10; index += 1) {
        codes.add((await createCampaign(alice, `Campagne ${index}`)).invitation.code);
      }

      expect(codes.size).toBe(10);
    });
  });

  describe('invitations', () => {
    it('lets the game master read the invitation', async () => {
      const campaign = await createCampaign(alice);

      const response = await http()
        .get(`/api/v1/campaigns/${campaign.id}/invitation`)
        .set('Cookie', alice.cookie);

      expect(response.status).toBe(200);
      expectContractShape(response.body, 'Invitation');
      expect(response.body.code).toBe(campaign.invitation.code);
    });

    it('previews a campaign from its code, whatever its case', async () => {
      const campaign = await createCampaign(alice);

      const response = await http()
        .post('/api/v1/invitations/lookup')
        .set('Cookie', bob.cookie)
        .send({ code: campaign.invitation.code.toLowerCase() });

      expect(response.status).toBe(200);
      expectContractShape(response.body, 'InvitationPreview');
      expect(response.body).toEqual({
        campaignName: 'La Mine perdue',
        gm: { id: alice.id, username: 'Alice' },
        playerCount: 0,
      });
    });

    it('answers 404 to an unknown code and 400 to a malformed one', async () => {
      const unknown = await http()
        .post('/api/v1/invitations/lookup')
        .set('Cookie', bob.cookie)
        .send({ code: '00000-00000' });
      const malformed = await http()
        .post('/api/v1/invitations/lookup')
        .set('Cookie', bob.cookie)
        .send({ code: 'ILOU0-00000' });

      expect(unknown.status).toBe(404);
      expect(unknown.body.detail).toBe('The invitation code is unknown.');
      expect(malformed.status).toBe(400);
      expect(malformed.body.errors).toEqual([{ field: 'code', code: 'invalid_format' }]);
    });

    it('limits guesses of invitation codes to 30 every 15 minutes', async () => {
      for (let attempt = 0; attempt < 30; attempt += 1) {
        await http()
          .post('/api/v1/invitations/lookup')
          .set('Cookie', bob.cookie)
          .send({ code: '00000-00000' });
      }

      const blocked = await join(bob, '00000-00000');

      expect(blocked.status).toBe(429);
      expect(blocked.headers['retry-after']).toBeDefined();
    });
  });

  describe('POST /campaigns/join', () => {
    it('makes the user a player and answers the player view', async () => {
      const campaign = await createCampaign(alice);

      const response = await join(bob, campaign.invitation.code);

      expect(response.status).toBe(200);
      expectContractShape(response.body, 'CampaignPlayerView');
      expect(response.body).toMatchObject({
        viewerRole: 'player',
        id: campaign.id,
        playerCount: 1,
        myCharacter: null,
      });
      expect(JSON.stringify(response.body)).not.toContain(campaign.invitation.code);
    });

    it('attaches the character of the player when it is given', async () => {
      const campaign = await createCampaign(alice);
      const arwen = context.characters.add(bob.id, 'Arwen');

      const response = await join(bob, campaign.invitation.code, arwen.id);

      expect(response.status).toBe(200);
      expect(response.body.myCharacter).toEqual(arwen);
    });

    it('answers 409 already_member to a player who joins twice and to the game master', async () => {
      const campaign = await createCampaign(alice);
      await join(bob, campaign.invitation.code);

      const twice = await join(bob, campaign.invitation.code);
      const gm = await join(alice, campaign.invitation.code);

      for (const response of [twice, gm]) {
        expect(response.status).toBe(409);
        expect(response.body.errors).toEqual([{ field: 'code', code: 'already_member' }]);
      }
    });

    it('answers 404 when the character belongs to someone else, and does not join', async () => {
      const campaign = await createCampaign(alice);
      const gimli = context.characters.add(alice.id, 'Gimli');

      const response = await join(bob, campaign.invitation.code, gimli.id);

      expect(response.status).toBe(404);
      expect(context.campaigns.members).toHaveLength(1);
    });

    it('answers 409 when the character is already in another campaign', async () => {
      const first = await createCampaign(alice, 'Première');
      const second = await createCampaign(alice, 'Seconde');
      const arwen = context.characters.add(bob.id, 'Arwen');
      await join(bob, first.invitation.code, arwen.id);

      const response = await join(bob, second.invitation.code, arwen.id);

      expect(response.status).toBe(409);
      expect(response.body.errors).toEqual([
        { field: 'characterId', code: 'character_already_in_campaign' },
      ]);
    });

    it('answers 404 to an unknown code', async () => {
      const response = await join(bob, 'ZZZZZ-ZZZZZ');

      expect(response.status).toBe(404);
    });
  });

  describe('GET /campaigns', () => {
    it('lets an account be game master here and player elsewhere', async () => {
      const mine = await createCampaign(alice, 'Chez Alice');
      const elsewhere = await createCampaign(bob, 'Chez Bob');
      const mira = context.characters.add(alice.id, 'Mira');
      await join(alice, elsewhere.invitation.code, mira.id);

      const response = await http().get('/api/v1/campaigns').set('Cookie', alice.cookie);

      expect(response.status).toBe(200);
      expectContractShape(response.body, 'CampaignSummaryPage');
      const items = response.body.items as { id: string; myRole: string }[];
      expect(items.map(({ id, myRole }) => ({ id, myRole }))).toEqual(
        expect.arrayContaining([
          { id: mine.id, myRole: 'gm' },
          { id: elsewhere.id, myRole: 'player' },
        ]),
      );
      const asPlayer = items.find((item) => item.id === elsewhere.id);
      const asGm = items.find((item) => item.id === mine.id);
      expect(asPlayer).toMatchObject({ myCharacter: mira, gm: { username: 'Bob' } });
      expect(asGm).not.toHaveProperty('myCharacter');
    });

    it('filters by role', async () => {
      await createCampaign(alice, 'Chez Alice');
      const elsewhere = await createCampaign(bob, 'Chez Bob');
      await join(alice, elsewhere.invitation.code);

      const response = await http()
        .get('/api/v1/campaigns?role=player')
        .set('Cookie', alice.cookie);

      expect(response.body.items.map((item: { id: string }) => item.id)).toEqual([elsewhere.id]);
    });

    it('lists only the campaigns of the user', async () => {
      await createCampaign(bob, 'Chez Bob');

      const response = await http().get('/api/v1/campaigns').set('Cookie', alice.cookie);

      expect(response.body).toEqual({ items: [], nextCursor: null });
    });

    it('lists the most recent activity first, page by page', async () => {
      const first = await createCampaign(alice, 'Première');
      context.clock.advance(MINUTE);
      const second = await createCampaign(alice, 'Seconde');
      context.clock.advance(MINUTE);
      await join(bob, first.invitation.code);

      const page1 = await http().get('/api/v1/campaigns?limit=1').set('Cookie', alice.cookie);
      const page2 = await http()
        .get(`/api/v1/campaigns?limit=1&cursor=${page1.body.nextCursor}`)
        .set('Cookie', alice.cookie);

      expect(page1.body.items.map((item: { id: string }) => item.id)).toEqual([first.id]);
      expect(page1.body.nextCursor).toEqual(expect.any(String));
      expect(page2.body.items.map((item: { id: string }) => item.id)).toEqual([second.id]);
      expect(page2.body.nextCursor).toBeNull();
    });

    it('checks the query with the contract', async () => {
      const responses = await Promise.all(
        ['role=admin', 'limit=0', 'limit=101', 'cursor=nope', 'sort=name'].map((query) =>
          http().get(`/api/v1/campaigns?${query}`).set('Cookie', alice.cookie),
        ),
      );

      expect(responses.map((response) => response.status)).toEqual([400, 400, 400, 400, 400]);
      expect(responses.map((response) => response.body.errors[0])).toEqual([
        { field: 'role', code: 'invalid_value' },
        { field: 'limit', code: 'too_small', params: { min: 1 } },
        { field: 'limit', code: 'too_large', params: { max: 100 } },
        { field: 'cursor', code: 'invalid_value' },
        { field: 'sort', code: 'unknown_field' },
      ]);
    });
  });

  describe('GET /campaigns/:campaignId', () => {
    it('answers the game master view with the invitation', async () => {
      const campaign = await createCampaign(alice);

      const response = await http()
        .get(`/api/v1/campaigns/${campaign.id}`)
        .set('Cookie', alice.cookie);

      expect(response.status).toBe(200);
      expectContractShape(response.body, 'CampaignView');
      expect(response.body.viewerRole).toBe('gm');
      expect(response.body.invitation.code).toBe(campaign.invitation.code);
    });

    it('answers the player view, with no data reserved to the game master', async () => {
      const campaign = await createCampaign(alice);
      await join(bob, campaign.invitation.code);

      const response = await http()
        .get(`/api/v1/campaigns/${campaign.id}`)
        .set('Cookie', bob.cookie);

      expect(response.status).toBe(200);
      expectContractShape(response.body, 'CampaignView');
      expect(response.body.viewerRole).toBe('player');
      expect(response.body).not.toHaveProperty('invitation');
      expect(JSON.stringify(response.body)).not.toContain(campaign.invitation.code);
    });
  });

  describe('GET /campaigns/:campaignId/members', () => {
    it('lists the game master first, then the players with their characters', async () => {
      const campaign = await createCampaign(alice);
      const carol = await registerUser(context.app, 'Carol');
      const arwen = context.characters.add(bob.id, 'Arwen');
      context.clock.advance(MINUTE);
      await join(bob, campaign.invitation.code, arwen.id);
      context.clock.advance(MINUTE);
      await join(carol, campaign.invitation.code);

      const response = await http()
        .get(`/api/v1/campaigns/${campaign.id}/members`)
        .set('Cookie', bob.cookie);

      expect(response.status).toBe(200);
      expectContractShape(response.body, 'MemberPage');
      expect(
        response.body.items.map(
          (member: { user: { username: string }; role: string; character: unknown }) => [
            member.user.username,
            member.role,
            member.character,
          ],
        ),
      ).toEqual([
        ['Alice', 'gm', null],
        ['Bob', 'player', arwen],
        ['Carol', 'player', null],
      ]);
    });

    it('pages the members', async () => {
      const campaign = await createCampaign(alice);
      await join(bob, campaign.invitation.code);

      const page1 = await http()
        .get(`/api/v1/campaigns/${campaign.id}/members?limit=1`)
        .set('Cookie', alice.cookie);
      const page2 = await http()
        .get(`/api/v1/campaigns/${campaign.id}/members?limit=1&cursor=${page1.body.nextCursor}`)
        .set('Cookie', alice.cookie);

      expect(page1.body.items[0].user.username).toBe('Alice');
      expect(page2.body.items[0].user.username).toBe('Bob');
      expect(page2.body.nextCursor).toBeNull();
    });
  });

  describe('PUT /campaigns/:campaignId/members/me/character', () => {
    async function setCharacter(user: TestUser, campaignId: string, characterId: string) {
      return http()
        .put(`/api/v1/campaigns/${campaignId}/members/me/character`)
        .set('Cookie', user.cookie)
        .send({ characterId });
    }

    it('attaches a character of the player', async () => {
      const campaign = await createCampaign(alice);
      await join(bob, campaign.invitation.code);
      const arwen = context.characters.add(bob.id, 'Arwen');

      const response = await setCharacter(bob, campaign.id, arwen.id);

      expect(response.status).toBe(200);
      expectContractShape(response.body, 'Member');
      expect(response.body).toMatchObject({
        user: { id: bob.id },
        role: 'player',
        character: arwen,
      });
    });

    it('accepts the same character twice', async () => {
      const campaign = await createCampaign(alice);
      const arwen = context.characters.add(bob.id, 'Arwen');
      await join(bob, campaign.invitation.code, arwen.id);

      const response = await setCharacter(bob, campaign.id, arwen.id);

      expect(response.status).toBe(200);
    });

    it('frees the previous character, which can then go to another campaign', async () => {
      const first = await createCampaign(alice, 'Première');
      const second = await createCampaign(alice, 'Seconde');
      const arwen = context.characters.add(bob.id, 'Arwen');
      const legolas = context.characters.add(bob.id, 'Legolas');
      await join(bob, first.invitation.code, arwen.id);
      await setCharacter(bob, first.id, legolas.id);

      const response = await join(bob, second.invitation.code, arwen.id);

      expect(response.status).toBe(200);
    });

    it('answers 404 for the character of someone else', async () => {
      const campaign = await createCampaign(alice);
      await join(bob, campaign.invitation.code);
      const gimli = context.characters.add(alice.id, 'Gimli');

      const response = await setCharacter(bob, campaign.id, gimli.id);

      expect(response.status).toBe(404);
      expect(response.body.detail).toBe('The requested character was not found.');
    });

    it('answers 409 for a character already in another campaign', async () => {
      const first = await createCampaign(alice, 'Première');
      const second = await createCampaign(alice, 'Seconde');
      const arwen = context.characters.add(bob.id, 'Arwen');
      await join(bob, first.invitation.code, arwen.id);
      await join(bob, second.invitation.code);

      const response = await setCharacter(bob, second.id, arwen.id);

      expect(response.status).toBe(409);
      expect(response.body.errors).toEqual([
        { field: 'characterId', code: 'character_already_in_campaign' },
      ]);
    });
  });
});
