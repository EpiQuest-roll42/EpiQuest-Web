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

export const NEW_ENCOUNTER_SLUG = 'nouvelle';

export function encounterPath(campaignId: string, encounterId: string): string {
  return `${campaignPreparationPath(campaignId)}/rencontres/${segment(encounterId)}`;
}

export function mapEditorPath(campaignId: string, mapId: string): string {
  return `${campaignPreparationPath(campaignId)}/cartes/${segment(mapId)}`;
}

export function characterLevelUpPath(characterId: string): string {
  return `${characterSheetPath(characterId)}/niveau-superieur`;
}

export function campaignSessionPath(campaignId: string): string {
  return `${campaignPath(campaignId)}/partie`;
}

export function leaveCampaignPath(campaignId: string): string {
  return `${campaignPath(campaignId)}/quitter`;
}

export const NEW_CHARACTER_PATH = '/personnages/nouveau';

export function characterCreationPath(characterId: string, step?: string): string {
  const base = `${characterSheetPath(characterId)}/creation`;
  return step === undefined ? base : `${base}/${segment(step)}`;
}

export function chooseCharacterPath(campaignId: string): string {
  return `${campaignPath(campaignId)}/personnage`;
}

export function campaignPlayersPath(campaignId: string): string {
  return `${campaignPreparationPath(campaignId)}/joueurs`;
}

export const CAMPAIGN_LIST_PATH = '/campagnes';
