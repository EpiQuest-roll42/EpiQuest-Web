import type { CampaignView, CharacterBrief } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';

export const CAMPAIGN_LOAD_ERROR_MESSAGE = 'Impossible de charger la campagne. Réessayez.';
export const CAMPAIGN_NOT_FOUND_MESSAGE =
  "Cette campagne n'existe pas ou vous n'en êtes pas membre.";
export const ACTION_FAILED_MESSAGE = "L'action n'a pas abouti. Réessayez.";

export function campaignErrorMessage(error: unknown): string {
  return error instanceof ApiError && (error.problem.status === 404 || error.problem.status === 403)
    ? CAMPAIGN_NOT_FOUND_MESSAGE
    : CAMPAIGN_LOAD_ERROR_MESSAGE;
}

export function errorCode(error: unknown): string | null {
  if (!(error instanceof ApiError)) {
    return null;
  }
  return error.problem.errors?.[0]?.code ?? null;
}

export function characterDetails(
  character: Pick<CharacterBrief, 'level' | 'species' | 'class'>,
): string {
  return [
    character.species?.name,
    character.class === null ? null : `${character.class.name} niveau ${character.level}`,
  ]
    .filter((part): part is string => typeof part === 'string')
    .join(' · ');
}

export function characterLine(character: CharacterBrief | null | undefined): string {
  if (character === null || character === undefined) {
    return 'Pas encore de personnage';
  }
  const details = characterDetails(character);
  return details === '' ? character.name : `${character.name} · ${details}`;
}

export function isGameMasterOf(campaign: CampaignView | undefined): boolean {
  return campaign?.viewerRole === 'gm';
}
