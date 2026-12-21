import { Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ContractBody } from '../common/contract-body.js';
import { toCurrentUser } from '../users/current-user.js';
import type { CurrentUser } from '../users/user.types.js';
import { AuthService } from './auth.service.js';
import type { ChangePasswordInput } from './auth.types.js';
import { CurrentSession } from './current-session.decorator.js';
import { ThrottleCredentials } from './rate-limit.js';
import type { AuthenticatedSession } from './session.service.js';

@Controller('users/me')
export class CurrentUserController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  getCurrentUser(@CurrentSession() session: AuthenticatedSession): CurrentUser {
    return toCurrentUser(session.user);
  }

  @ThrottleCredentials()
  @Post('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  changePassword(
    @CurrentSession() session: AuthenticatedSession,
    @ContractBody('ChangePasswordInput') input: ChangePasswordInput,
  ): Promise<void> {
    return this.auth.changePassword(session, input);
  }
}
