import { describe, expect, it } from 'vitest';
import {
  CREATE_CAMPAIGN_PATH,
  campaignPath,
  campaignPreparationPath,
  campaignSessionPath,
  characterSheetPath,
  leaveCampaignPath,
  transferGameMasterPath,
} from '../viewModels/campaignPaths';

const campaignId = '00000000-0000-4000-8000-000000000011';

describe('campaignPaths', () => {
  it('gives the address of each campaign screen', () => {
    expect(CREATE_CAMPAIGN_PATH).toBe('/campagnes/nouvelle');
    expect(campaignPath(campaignId)).toBe(`/campagnes/${campaignId}`);
    expect(campaignPreparationPath(campaignId)).toBe(`/campagnes/${campaignId}/preparation`);
    expect(campaignSessionPath(campaignId)).toBe(`/campagnes/${campaignId}/partie`);
    expect(leaveCampaignPath(campaignId)).toBe(`/campagnes/${campaignId}/quitter`);
    expect(transferGameMasterPath(campaignId)).toBe(`/campagnes/${campaignId}/transferer`);
    expect(characterSheetPath('00000000-0000-4000-8000-000000000021')).toBe(
      '/personnages/00000000-0000-4000-8000-000000000021',
    );
  });

  it('encodes the identifier, so an unexpected value cannot change the address', () => {
    expect(campaignPath('a/../b?c#d')).toBe('/campagnes/a%2F..%2Fb%3Fc%23d');
    expect(characterSheetPath('x/y')).toBe('/personnages/x%2Fy');
  });
});
