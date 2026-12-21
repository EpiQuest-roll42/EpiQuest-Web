import type { CookieOptions, Response } from 'express';
import { SESSION_LIFETIME_MS } from './session-policy.js';

export const SESSION_COOKIE = 'lanterne_session';

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/',
} as const satisfies CookieOptions;

export function setSessionCookie(response: Response, token: string): void {
  response.cookie(SESSION_COOKIE, token, { ...COOKIE_OPTIONS, maxAge: SESSION_LIFETIME_MS });
}

export function clearSessionCookie(response: Response): void {
  response.cookie(SESSION_COOKIE, '', { ...COOKIE_OPTIONS, maxAge: 0 });
}

export function readSessionCookie(header: string | undefined): string | undefined {
  for (const pair of header?.split(';') ?? []) {
    const separator = pair.indexOf('=');
    if (separator !== -1 && pair.slice(0, separator).trim() === SESSION_COOKIE) {
      const value = pair.slice(separator + 1).trim();
      return value === '' ? undefined : value;
    }
  }
  return undefined;
}
