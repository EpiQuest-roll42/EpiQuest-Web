export const CAMPAIGN_ROLES = ['gm', 'player'] as const;

export type CampaignRole = (typeof CAMPAIGN_ROLES)[number];
