import { randomUUID } from 'node:crypto';
import type { Session } from '../src/auth/session.entity.js';
import { type NewSession, SessionStore, type StoredSession } from '../src/auth/session.store.js';
import type { CampaignRole } from '../src/campaigns/campaign-role.js';
import { MembershipStore } from '../src/campaigns/membership.store.js';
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

export class MemoryMembershipStore extends MembershipStore {
  private readonly roles = new Map<string, CampaignRole>();

  add(campaignId: string, userId: string, role: CampaignRole): void {
    this.roles.set(`${campaignId}:${userId}`, role);
  }

  async findRole(campaignId: string, userId: string): Promise<CampaignRole | null> {
    return this.roles.get(`${campaignId}:${userId}`) ?? null;
  }
}
