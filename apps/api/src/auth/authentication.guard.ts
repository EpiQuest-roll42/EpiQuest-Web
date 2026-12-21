import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import type { AuthenticatedRequest } from './current-session.decorator.js';
import { IS_PUBLIC } from './public.decorator.js';
import { clearSessionCookie, readSessionCookie } from './session-cookie.js';
import type { SessionKind } from './session-token.js';
import { SessionService } from './session.service.js';

interface Credentials {
  token: string;
  kind: SessionKind;
}

function readCredentials(request: AuthenticatedRequest): Credentials | null {
  const authorization = request.headers.authorization;
  if (authorization !== undefined) {
    const match = /^Bearer ([^\s]+)$/i.exec(authorization.trim());
    return match?.[1] === undefined ? null : { token: match[1], kind: 'bearer' };
  }
  const cookie = readSessionCookie(request.headers.cookie);
  return cookie === undefined ? null : { token: cookie, kind: 'cookie' };
}

@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic === true) {
      return true;
    }

    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const credentials = readCredentials(request);
    if (credentials === null) {
      throw new UnauthorizedException('Authentication is required.');
    }

    const session = await this.sessions.resolve(credentials.token, credentials.kind);
    if (session === null) {
      if (credentials.kind === 'cookie') {
        clearSessionCookie(http.getResponse<Response>());
      }
      throw new UnauthorizedException('The session is invalid or has expired.');
    }
    request.authSession = session;
    return true;
  }
}
