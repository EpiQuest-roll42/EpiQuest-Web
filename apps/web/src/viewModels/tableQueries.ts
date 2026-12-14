export const TABLE_REFRESH_MS = 5000;
export const GM_JOURNAL_LIMIT = 50;

export const tableKeys = {
  all: (campaignId: string) => ['table', campaignId] as const,
  campaign: (campaignId: string) => ['campaigns', 'detail', campaignId] as const,
  scene: (campaignId: string) => ['table', campaignId, 'scene'] as const,
  sessions: (campaignId: string) => ['table', campaignId, 'sessions'] as const,
  journal: (campaignId: string) => ['table', campaignId, 'journal'] as const,
  documents: (campaignId: string) => ['table', campaignId, 'documents'] as const,
  members: (campaignId: string) => ['table', campaignId, 'members'] as const,
  invitation: (campaignId: string) => ['table', campaignId, 'invitation'] as const,
  records: (campaignId: string, kind: string) => ['table', campaignId, 'records', kind] as const,
  encounters: (campaignId: string) => ['table', campaignId, 'encounters'] as const,
  encounter: (campaignId: string, encounterId: string) =>
    ['table', campaignId, 'encounters', encounterId] as const,
  maps: (campaignId: string) => ['table', campaignId, 'maps'] as const,
  map: (campaignId: string, mapId: string) => ['table', campaignId, 'maps', mapId] as const,
  displaySessions: (campaignId: string) => ['table', campaignId, 'display-sessions'] as const,
  combat: (campaignId: string, combatId: string) =>
    ['table', campaignId, 'combat', combatId] as const,
};
