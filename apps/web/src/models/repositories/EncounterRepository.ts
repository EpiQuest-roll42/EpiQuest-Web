import type {
  CreateEncounterInput,
  Encounter,
  EncounterPage,
  ParameterCampaignId,
  ParameterEncounterId,
  PlaceEncounterInput,
  PlacedEncounter,
  UpdateEncounterInput,
} from '../api/schema';

export interface EncounterRepository {
  list(campaignId: ParameterCampaignId): Promise<EncounterPage>;
  create(campaignId: ParameterCampaignId, input: CreateEncounterInput): Promise<Encounter>;
  get(encounterId: ParameterEncounterId): Promise<Encounter>;
  update(encounterId: ParameterEncounterId, input: UpdateEncounterInput): Promise<Encounter>;
  remove(encounterId: ParameterEncounterId): Promise<void>;
  place(encounterId: ParameterEncounterId, input: PlaceEncounterInput): Promise<PlacedEncounter>;
}
