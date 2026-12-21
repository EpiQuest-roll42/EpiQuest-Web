import { Injectable } from '@nestjs/common';
import { Clock } from '../common/clock.js';
import type { User } from '../users/user.entity.js';
import type { Session } from './session.entity.js';
import {
  SESSION_IDLE_TIMEOUT_MS,
  SESSION_LIFETIME_MS,
  SESSION_TOUCH_INTERVAL_MS,
} from './session-policy.js';
import { SessionStore } from './session.store.js';
import { generateSessionToken, hashSessionToken, type SessionKind } from './session-token.js';

export interface AuthenticatedSession {
  readonly sessionId: string;
  readonly kind: SessionKind;
  readonly user: User;
}

export interface OpenedSession {
  readonly token: string;
  readonly expiresInSeconds: number;
}

@Injectable()
export class SessionService {
  constructor(
    private readonly store: SessionStore,
    private readonly clock: Clock,
  ) {}

  async open(userId: string, kind: SessionKind): Promise<OpenedSession> {
    const now = this.clock.now();
    await this.store.deleteExpired(
      userId,
      new Date(now.getTime() - SESSION_IDLE_TIMEOUT_MS),
      new Date(now.getTime() - SESSION_LIFETIME_MS),
    );
    const token = generateSessionToken(kind);
    await this.store.create({
      userId,
      kind,
      tokenHash: hashSessionToken(token),
      createdAt: now,
      lastUsedAt: now,
    });
    return {
      token,
      expiresInSeconds: Math.min(SESSION_IDLE_TIMEOUT_MS, SESSION_LIFETIME_MS) / 1000,
    };
  }

  async resolve(token: string, kind: SessionKind): Promise<AuthenticatedSession | null> {
    const stored = await this.store.findByTokenHash(hashSessionToken(token));
    if (stored === null || stored.session.kind !== kind) {
      return null;
    }
    const { session, user } = stored;
    const now = this.clock.now();
    if (isExpired(session, now)) {
      await this.store.delete(session.id);
      return null;
    }
    if (now.getTime() - session.lastUsedAt.getTime() >= SESSION_TOUCH_INTERVAL_MS) {
      await this.store.touch(session.id, now);
    }
    return { sessionId: session.id, kind, user };
  }

  close(sessionId: string): Promise<void> {
    return this.store.delete(sessionId);
  }

  closeOthers(userId: string, keptSessionId: string): Promise<void> {
    return this.store.deleteOthers(userId, keptSessionId);
  }
}

function isExpired(session: Session, now: Date): boolean {
  const idle = now.getTime() - session.lastUsedAt.getTime();
  const age = now.getTime() - session.createdAt.getTime();
  return idle >= SESSION_IDLE_TIMEOUT_MS || age >= SESSION_LIFETIME_MS;
}
