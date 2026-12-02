import type { ParameterCampaignId, ScenePartyView } from '../api/schema';

export interface PlayerSceneRepository {
  getScene(campaignId: ParameterCampaignId, displayToken: string): Promise<ScenePartyView>;
}
