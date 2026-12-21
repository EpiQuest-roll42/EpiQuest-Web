import { Controller, Header, HttpCode, HttpStatus, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ContractBody } from '../common/contract-body.js';
import { toCurrentUser } from '../users/current-user.js';
import type { CurrentUser } from '../users/user.types.js';
import { AuthService } from './auth.service.js';
import type { LoginInput, RegisterInput, TokenResponse } from './auth.types.js';
import { CurrentSession } from './current-session.decorator.js';
import { Public } from './public.decorator.js';
import { ThrottleCredentials, ThrottleRegistration } from './rate-limit.js';
import { clearSessionCookie, setSessionCookie } from './session-cookie.js';
import { type AuthenticatedSession, SessionService } from './session.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @Public()
  @ThrottleRegistration()
  @Post('register')
  async register(
    @ContractBody('RegisterInput') input: RegisterInput,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CurrentUser> {
    const user = await this.auth.register(input);
    const { token } = await this.sessions.open(user.id, 'cookie');
    setSessionCookie(response, token);
    return toCurrentUser(user);
  }

  @Public()
  @ThrottleCredentials()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @ContractBody('LoginInput') input: LoginInput,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CurrentUser> {
    const user = await this.auth.authenticate(input);
    const { token } = await this.sessions.open(user.id, 'cookie');
    setSessionCookie(response, token);
    return toCurrentUser(user);
  }

  @Public()
  @ThrottleCredentials()
  @Post('token')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async createToken(@ContractBody('LoginInput') input: LoginInput): Promise<TokenResponse> {
    const user = await this.auth.authenticate(input);
    const { token, expiresInSeconds } = await this.sessions.open(user.id, 'bearer');
    return { accessToken: token, tokenType: 'Bearer', expiresIn: expiresInSeconds };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentSession() session: AuthenticatedSession,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessions.close(session.sessionId);
    if (session.kind === 'cookie') {
      clearSessionCookie(response);
    }
  }
}
