import { Throttle } from '@nestjs/throttler';
import { CREDENTIALS_RATE_LIMIT, REGISTER_RATE_LIMIT } from './session-policy.js';

export const ThrottleCredentials = (): MethodDecorator & ClassDecorator =>
  Throttle({
    default: {
      ...CREDENTIALS_RATE_LIMIT,
      blockDuration: CREDENTIALS_RATE_LIMIT.ttl,
      generateKey: (_context, tracker) => `credentials:${tracker}`,
    },
  });

export const ThrottleRegistration = (): MethodDecorator & ClassDecorator =>
  Throttle({
    default: {
      ...REGISTER_RATE_LIMIT,
      generateKey: (_context, tracker) => `register:${tracker}`,
    },
  });
