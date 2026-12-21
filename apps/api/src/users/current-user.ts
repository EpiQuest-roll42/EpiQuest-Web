import type { User } from './user.entity.js';
import type { CurrentUser } from './user.types.js';

export function toCurrentUser(user: User): CurrentUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
  };
}
