import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, type Repository } from 'typeorm';
import { User } from './user.entity.js';
import type { NewUser } from './user.types.js';

export type UniqueUserField = 'email' | 'username';

export class DuplicateUserError extends Error {
  override readonly name = 'DuplicateUserError';

  constructor(readonly field: UniqueUserField) {
    super(`A user with this ${field} already exists.`);
  }
}

export abstract class UserStore {
  abstract findById(id: string): Promise<User | null>;
  abstract findByEmail(email: string): Promise<User | null>;
  abstract findTakenFields(email: string, username: string): Promise<UniqueUserField[]>;
  abstract create(user: NewUser): Promise<User>;
  abstract updatePasswordHash(id: string, passwordHash: string): Promise<void>;
}

const UNIQUE_VIOLATION = '23505';
const FIELD_BY_CONSTRAINT: Record<string, UniqueUserField> = {
  users_email_lower_key: 'email',
  users_username_lower_key: 'username',
};

function duplicateField(error: unknown): UniqueUserField | undefined {
  if (!(error instanceof QueryFailedError)) {
    return undefined;
  }
  const driverError = error.driverError as { code?: string; constraint?: string };
  if (driverError.code !== UNIQUE_VIOLATION || driverError.constraint === undefined) {
    return undefined;
  }
  return FIELD_BY_CONSTRAINT[driverError.constraint];
}

@Injectable()
export class TypeOrmUserStore extends UserStore {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {
    super();
  }

  findById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .where('lower(user.email) = lower(:email)', { email })
      .getOne();
  }

  async findTakenFields(email: string, username: string): Promise<UniqueUserField[]> {
    const matches = await this.users
      .createQueryBuilder('user')
      .where('lower(user.email) = lower(:email)', { email })
      .orWhere('lower(user.username) = lower(:username)', { username })
      .getMany();
    const taken: UniqueUserField[] = [];
    if (matches.some((user) => user.email.toLowerCase() === email.toLowerCase())) {
      taken.push('email');
    }
    if (matches.some((user) => user.username.toLowerCase() === username.toLowerCase())) {
      taken.push('username');
    }
    return taken;
  }

  async create(user: NewUser): Promise<User> {
    try {
      return await this.users.save(this.users.create(user));
    } catch (error) {
      const field = duplicateField(error);
      throw field === undefined ? error : new DuplicateUserError(field);
    }
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.users.update({ id }, { passwordHash });
  }
}
