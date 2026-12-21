const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export const SESSION_IDLE_TIMEOUT_MS = 7 * DAY_MS;
export const SESSION_LIFETIME_MS = 30 * DAY_MS;
export const SESSION_TOUCH_INTERVAL_MS = HOUR_MS;

export const CREDENTIALS_RATE_LIMIT = { limit: 20, ttl: 15 * MINUTE_MS };
export const REGISTER_RATE_LIMIT = { limit: 10, ttl: HOUR_MS };
export const DEFAULT_RATE_LIMIT = { limit: 300, ttl: MINUTE_MS };
