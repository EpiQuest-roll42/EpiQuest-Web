import type { ParameterCampaignId, SceneGmView, SceneView, SetActiveMapInput } from '../api/schema';

export interface SceneRepository {
  getScene(campaignId: ParameterCampaignId): Promise<SceneView>;
  setActiveMap(campaignId: ParameterCampaignId, input: SetActiveMapInput): Promise<SceneGmView>;
}
