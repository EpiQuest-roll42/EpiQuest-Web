import { createParamDecorator, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedSession } from './session.service.js';

export interface AuthenticatedRequest extends Request {
  authSession?: AuthenticatedSession;
}

export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedSession => {
    const session = context.switchToHttp().getRequest<AuthenticatedRequest>().authSession;
    if (session === undefined) {
      throw new UnauthorizedException('Authentication is required.');
    }
    return session;
  },
);
