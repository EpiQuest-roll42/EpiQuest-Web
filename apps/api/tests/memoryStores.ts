import { randomUUID } from 'node:crypto';
import type { Session } from '../src/auth/session.entity.js';
import { type NewSession, SessionStore, type StoredSession } from '../src/auth/session.store.js';
import type { CampaignRole } from '../src/campaigns/campaign-role.js';
import {
  AlreadyMemberError,
  CampaignStore,
  CharacterAlreadyInCampaignError,
  InvitationCodeTakenError,
  type NewPlayer,
} from '../src/campaigns/campaign.store.js';
import type {
  CampaignRecord,
  MemberRecord,
  MyCampaignRecord,
  NewCampaign,
} from '../src/campaigns/campaign.types.js';
import type { CharacterBrief } from '../src/characters/character-brief.js';
import { CharacterStore } from '../src/characters/character.store.js';
import type { PageRequest } from '../src/common/pagination.js';
import { Clock } from '../src/common/clock.js';
import type { User } from '../src/users/user.entity.js';
import { DuplicateUserError, type UniqueUserField, UserStore } from '../src/users/user.store.js';
import type { NewUser } from '../src/users/user.types.js';

export class FakeClock extends Clock {
  private current = new Date('2026-12-21T10:00:00Z');

  now(): Date {
    return new Date(this.current);
  }

  advance(milliseconds: number): void {
    this.current = new Date(this.current.getTime() + milliseconds);
  }
}

export class MemoryUserStore extends UserStore {
  readonly users: User[] = [];

  constructor(private readonly clock: Clock) {
    super();
  }

  async findById(id: string): Promise<User | null> {
    return this.users.find((user) => user.id === id) ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.users.find((user) => user.email.toLowerCase() === email.toLowerCase()) ?? null;
  }

  async findTakenFields(email: string, username: string): Promise<UniqueUserField[]> {
    const taken: UniqueUserField[] = [];
    if (this.users.some((user) => user.email.toLowerCase() === email.toLowerCase())) {
      taken.push('email');
    }
    if (this.users.some((user) => user.username.toLowerCase() === username.toLowerCase())) {
      taken.push('username');
    }
    return taken;
  }

  async create(newUser: NewUser): Promise<User> {
    const [taken] = await this.findTakenFields(newUser.email, newUser.username);
    if (taken !== undefined) {
      throw new DuplicateUserError(taken);
    }
    const user: User = { id: randomUUID(), createdAt: this.clock.now(), ...newUser };
    this.users.push(user);
    return user;
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    const user = this.users.find((candidate) => candidate.id === id);
    if (user !== undefined) {
      user.passwordHash = passwordHash;
    }
  }
}

export class MemorySessionStore extends SessionStore {
  sessions: Session[] = [];

  constructor(private readonly users: MemoryUserStore) {
    super();
  }

  async create(newSession: NewSession): Promise<Session> {
    const session: Session = { id: randomUUID(), ...newSession };
    this.sessions.push(session);
    return session;
  }

  async findByTokenHash(tokenHash: string): Promise<StoredSession | null> {
    const session = this.sessions.find((candidate) => candidate.tokenHash === tokenHash);
    const user = session && (await this.users.findById(session.userId));
    return session && user ? { session: { ...session }, user: { ...user } } : null;
  }

  async touch(id: string, lastUsedAt: Date): Promise<void> {
    const session = this.sessions.find((candidate) => candidate.id === id);
    if (session !== undefined) {
      session.lastUsedAt = lastUsedAt;
    }
  }

  async delete(id: string): Promise<void> {
    this.sessions = this.sessions.filter((session) => session.id !== id);
  }

  async deleteOthers(userId: string, keptId: string): Promise<void> {
    this.sessions = this.sessions.filter(
      (session) => session.userId !== userId || session.id === keptId,
    );
  }

  async deleteExpired(userId: string, usedBefore: Date, createdBefore: Date): Promise<void> {
    this.sessions = this.sessions.filter(
      (session) =>
        session.userId !== userId ||
        (session.lastUsedAt >= usedBefore && session.createdAt >= createdBefore),
    );
  }
}

function toBrief(character: CharacterBrief): CharacterBrief {
  return {
    id: character.id,
    name: character.name,
    status: character.status,
    level: character.level,
    species: character.species,
    class: character.class,
  };
}

export class MemoryCharacterStore extends CharacterStore {
  readonly characters: (CharacterBrief & { ownerId: string })[] = [];

  add(ownerId: string, name: string): CharacterBrief {
    const character = {
      id: randomUUID(),
      ownerId,
      name,
      status: 'active' as const,
      level: 3,
      species: { id: 'elf', name: 'Elfe' },
      class: { id: 'ranger', name: 'Rôdeur' },
    };
    this.characters.push(character);
    return toBrief(character);
  }

  brief(characterId: string | null): CharacterBrief | null {
    const character = this.characters.find((candidate) => candidate.id === characterId);
    return character === undefined ? null : toBrief(character);
  }

  async findOwnedBrief(characterId: string, ownerId: string): Promise<CharacterBrief | null> {
    const owned = this.characters.some(
      (character) => character.id === characterId && character.ownerId === ownerId,
    );
    return owned ? this.brief(characterId) : null;
  }
}

interface StoredCampaign {
  id: string;
  name: string;
  description: string | null;
  invitationCode: string;
  invitationCreatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredMember {
  campaignId: string;
  userId: string;
  role: CampaignRole;
  characterId: string | null;
  joinedAt: Date;
}

export class MemoryCampaignStore extends CampaignStore {
  readonly campaigns: StoredCampaign[] = [];
  readonly members: StoredMember[] = [];
  takenInvitationCodes = 0;

  constructor(
    private readonly users: MemoryUserStore,
    private readonly characters: MemoryCharacterStore,
  ) {
    super();
  }

  add(campaignId: string, userId: string, role: CampaignRole): void {
    this.members.push({ campaignId, userId, role, characterId: null, joinedAt: new Date(0) });
  }

  async findRole(campaignId: string, userId: string): Promise<CampaignRole | null> {
    return this.member(campaignId, userId)?.role ?? null;
  }

  async create(campaign: NewCampaign): Promise<CampaignRecord> {
    if (this.takenInvitationCodes > 0) {
      this.takenInvitationCodes -= 1;
      throw new InvitationCodeTakenError();
    }
    const stored: StoredCampaign = {
      id: randomUUID(),
      name: campaign.name,
      description: campaign.description,
      invitationCode: campaign.invitationCode,
      invitationCreatedAt: campaign.now,
      createdAt: campaign.now,
      updatedAt: campaign.now,
    };
    this.campaigns.push(stored);
    this.members.push({
      campaignId: stored.id,
      userId: campaign.gmId,
      role: 'gm',
      characterId: null,
      joinedAt: campaign.now,
    });
    const record = this.record(stored);
    if (record === null) {
      throw new Error('The created campaign has no game master.');
    }
    return record;
  }

  async findById(id: string): Promise<CampaignRecord | null> {
    const stored = this.campaigns.find((campaign) => campaign.id === id);
    return stored === undefined ? null : this.record(stored);
  }

  async findByInvitationCode(code: string): Promise<CampaignRecord | null> {
    const stored = this.campaigns.find((campaign) => campaign.invitationCode === code);
    return stored === undefined ? null : this.record(stored);
  }

  async listForUser(
    userId: string,
    role: CampaignRole | undefined,
    page: PageRequest,
  ): Promise<MyCampaignRecord[]> {
    const mine = await Promise.all(
      this.members
        .filter(
          (member) => member.userId === userId && (role === undefined || member.role === role),
        )
        .map(async (member) => ({ member, campaign: await this.findById(member.campaignId) })),
    );
    return mine
      .filter(
        (row): row is { member: StoredMember; campaign: CampaignRecord } => row.campaign !== null,
      )
      .sort(
        (a, b) =>
          b.campaign.updatedAt.getTime() - a.campaign.updatedAt.getTime() ||
          a.campaign.id.localeCompare(b.campaign.id),
      )
      .slice(page.offset, page.offset + page.limit + 1)
      .map(({ member, campaign }) => ({
        campaign,
        role: member.role,
        character: this.characters.brief(member.characterId),
      }));
  }

  async findMember(campaignId: string, userId: string): Promise<MemberRecord | null> {
    const member = this.member(campaignId, userId);
    return member === undefined ? null : this.memberRecord(member);
  }

  async listMembers(campaignId: string, page: PageRequest): Promise<MemberRecord[]> {
    return this.members
      .filter((member) => member.campaignId === campaignId)
      .sort(
        (a, b) =>
          a.role.localeCompare(b.role) ||
          a.joinedAt.getTime() - b.joinedAt.getTime() ||
          a.userId.localeCompare(b.userId),
      )
      .slice(page.offset, page.offset + page.limit + 1)
      .map((member) => this.memberRecord(member));
  }

  async findCharacterCampaign(characterId: string): Promise<string | null> {
    return this.members.find((member) => member.characterId === characterId)?.campaignId ?? null;
  }

  async addPlayer(player: NewPlayer): Promise<void> {
    if (this.member(player.campaignId, player.userId) !== undefined) {
      throw new AlreadyMemberError();
    }
    this.checkCharacterFree(player.characterId, player.campaignId, player.userId);
    this.members.push({
      campaignId: player.campaignId,
      userId: player.userId,
      role: 'player',
      characterId: player.characterId,
      joinedAt: player.now,
    });
    this.touch(player.campaignId, player.now);
  }

  async setCharacter(
    campaignId: string,
    userId: string,
    characterId: string,
    now: Date,
  ): Promise<void> {
    this.checkCharacterFree(characterId, campaignId, userId);
    const member = this.member(campaignId, userId);
    if (member !== undefined) {
      member.characterId = characterId;
    }
    this.touch(campaignId, now);
  }

  private checkCharacterFree(characterId: string | null, campaignId: string, userId: string): void {
    const holder = this.members.find((member) => member.characterId === characterId);
    if (
      characterId !== null &&
      holder !== undefined &&
      (holder.campaignId !== campaignId || holder.userId !== userId)
    ) {
      throw new CharacterAlreadyInCampaignError();
    }
  }

  private touch(campaignId: string, now: Date): void {
    const campaign = this.campaigns.find((candidate) => candidate.id === campaignId);
    if (campaign !== undefined) {
      campaign.updatedAt = now;
    }
  }

  private member(campaignId: string, userId: string): StoredMember | undefined {
    return this.members.find(
      (member) => member.campaignId === campaignId && member.userId === userId,
    );
  }

  private publicUser(userId: string) {
    const user = this.users.users.find((candidate) => candidate.id === userId);
    return { id: userId, username: user?.username ?? 'unknown' };
  }

  private memberRecord(member: StoredMember): MemberRecord {
    return {
      user: this.publicUser(member.userId),
      role: member.role,
      character: this.characters.brief(member.characterId),
      joinedAt: member.joinedAt,
    };
  }

  private record(stored: StoredCampaign): CampaignRecord | null {
    const gm = this.members.find(
      (member) => member.campaignId === stored.id && member.role === 'gm',
    );
    if (gm === undefined) {
      return null;
    }
    return {
      ...stored,
      gm: this.publicUser(gm.userId),
      playerCount: this.members.filter(
        (member) => member.campaignId === stored.id && member.role === 'player',
      ).length,
    };
  }
}
