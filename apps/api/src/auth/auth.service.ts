import { Injectable, UnauthorizedException } from '@nestjs/common';
import { conflictProblem, type FieldError, validationProblem } from '../common/problem.js';
import type { User } from '../users/user.entity.js';
import { DuplicateUserError, type UniqueUserField, UserStore } from '../users/user.store.js';
import type { ChangePasswordInput, LoginInput, RegisterInput } from './auth.types.js';
import { PasswordHasher } from './password-hasher.js';
import type { AuthenticatedSession } from './session.service.js';
import { SessionService } from './session.service.js';

export const INVALID_CREDENTIALS_DETAIL = 'The email or password is incorrect.';

const CONFLICT_DETAILS: Record<UniqueUserField, string> = {
  email: 'An account with this email already exists.',
  username: 'This username is already taken.',
};

function takenProblem(fields: readonly UniqueUserField[]) {
  const errors: FieldError[] = fields.map((field) => ({ field, code: 'already_taken' }));
  const detail =
    fields.length === 1 && fields[0] !== undefined
      ? CONFLICT_DETAILS[fields[0]]
      : 'This email and this username are already taken.';
  return conflictProblem(errors, detail);
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UserStore,
    private readonly hasher: PasswordHasher,
    private readonly sessions: SessionService,
  ) {}

  async register(input: RegisterInput): Promise<User> {
    const taken = await this.users.findTakenFields(input.email, input.username);
    if (taken.length > 0) {
      throw takenProblem(taken);
    }
    const passwordHash = await this.hasher.hash(input.password);
    try {
      return await this.users.create({
        email: input.email,
        username: input.username,
        passwordHash,
      });
    } catch (error) {
      if (error instanceof DuplicateUserError) {
        throw takenProblem([error.field]);
      }
      throw error;
    }
  }

  async authenticate(input: LoginInput): Promise<User> {
    const user = await this.users.findByEmail(input.email);
    const valid =
      user === null
        ? await this.hasher.verifyDecoy(input.password)
        : await this.hasher.verify(user.passwordHash, input.password);
    if (user === null || !valid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_DETAIL);
    }
    return user;
  }

  async changePassword(session: AuthenticatedSession, input: ChangePasswordInput): Promise<void> {
    const { user } = session;
    if (!(await this.hasher.verify(user.passwordHash, input.currentPassword))) {
      throw validationProblem(
        [{ field: 'currentPassword', code: 'invalid_credentials' }],
        'The current password is incorrect.',
      );
    }
    await this.users.updatePasswordHash(user.id, await this.hasher.hash(input.newPassword));
    await this.sessions.closeOthers(user.id, session.sessionId);
  }
}
