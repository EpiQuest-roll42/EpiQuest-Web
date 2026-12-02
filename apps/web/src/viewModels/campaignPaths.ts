export const CREATE_CAMPAIGN_PATH = '/campagnes/nouvelle';

function segment(id: string): string {
  return encodeURIComponent(id);
}

export function campaignPath(campaignId: string): string {
  return `/campagnes/${segment(campaignId)}`;
}

export function campaignPreparationPath(campaignId: string): string {
  return `${campaignPath(campaignId)}/preparation`;
}

export function characterSheetPath(characterId: string): string {
  return `/personnages/${segment(characterId)}`;
}

export function campaignSessionPath(campaignId: string): string {
  return `${campaignPath(campaignId)}/partie`;
}

export function leaveCampaignPath(campaignId: string): string {
  return `${campaignPath(campaignId)}/quitter`;
}

export function transferGameMasterPath(campaignId: string): string {
  return `${campaignPath(campaignId)}/transferer`;
}
