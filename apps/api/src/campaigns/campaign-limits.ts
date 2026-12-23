const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

export const INVITATION_RATE_LIMIT = { limit: 30, ttl: 15 * MINUTE_MS };
export const CAMPAIGN_CREATION_RATE_LIMIT = { limit: 30, ttl: HOUR_MS };
