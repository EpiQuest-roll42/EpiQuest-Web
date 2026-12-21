import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Not, type Repository } from 'typeorm';
import type { User } from '../users/user.entity.js';
import { Session } from './session.entity.js';
import type { SessionKind } from './session-token.js';

export interface NewSession {
  userId: string;
  tokenHash: string;
  kind: SessionKind;
  createdAt: Date;
  lastUsedAt: Date;
}

export interface StoredSession {
  session: Session;
  user: User;
}

export abstract class SessionStore {
  abstract create(session: NewSession): Promise<Session>;
  abstract findByTokenHash(tokenHash: string): Promise<StoredSession | null>;
  abstract touch(id: string, lastUsedAt: Date): Promise<void>;
  abstract delete(id: string): Promise<void>;
  abstract deleteOthers(userId: string, keptId: string): Promise<void>;
  abstract deleteExpired(userId: string, usedBefore: Date, createdBefore: Date): Promise<void>;
}

@Injectable()
export class TypeOrmSessionStore extends SessionStore {
  constructor(@InjectRepository(Session) private readonly sessions: Repository<Session>) {
    super();
  }

  create(session: NewSession): Promise<Session> {
    return this.sessions.save(this.sessions.create(session));
  }

  async findByTokenHash(tokenHash: string): Promise<StoredSession | null> {
    const session = await this.sessions.findOne({
      where: { tokenHash },
      relations: { user: true },
    });
    if (session?.user === undefined) {
      return null;
    }
    return { session, user: session.user };
  }

  async touch(id: string, lastUsedAt: Date): Promise<void> {
    await this.sessions.update({ id }, { lastUsedAt });
  }

  async delete(id: string): Promise<void> {
    await this.sessions.delete({ id });
  }

  async deleteOthers(userId: string, keptId: string): Promise<void> {
    await this.sessions.delete({ userId, id: Not(keptId) });
  }

  async deleteExpired(userId: string, usedBefore: Date, createdBefore: Date): Promise<void> {
    await this.sessions.delete([
      { userId, lastUsedAt: LessThan(usedBefore) },
      { userId, createdAt: LessThan(createdBefore) },
    ]);
  }
}
