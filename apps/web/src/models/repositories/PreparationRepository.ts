import type {
  CreateGmNoteInput,
  CreateLocationInput,
  CreateNpcInput,
  CreateQuestInput,
  GmNote,
  Id,
  Location,
  Npc,
  ParameterCampaignId,
  ParameterCursor,
  ParameterLimit,
  Quest,
  UpdateGmNoteInput,
  UpdateLocationInput,
  UpdateNpcInput,
  UpdateQuestInput,
} from '../api/schema';

export interface CampaignRecordPage<Item> {
  items: Item[];
  nextCursor?: string | null;
}

export interface CampaignRecordRepository<Item, CreateInput, UpdateInput> {
  list(
    campaignId: ParameterCampaignId,
    params?: { cursor?: ParameterCursor; limit?: ParameterLimit },
  ): Promise<CampaignRecordPage<Item>>;
  create(campaignId: ParameterCampaignId, input: CreateInput): Promise<Item>;
  update(id: Id, input: UpdateInput): Promise<Item>;
  remove(id: Id): Promise<void>;
}

export type GmNoteRepository = CampaignRecordRepository<
  GmNote,
  CreateGmNoteInput,
  UpdateGmNoteInput
>;
export type NpcRepository = CampaignRecordRepository<Npc, CreateNpcInput, UpdateNpcInput>;
export type LocationRepository = CampaignRecordRepository<
  Location,
  CreateLocationInput,
  UpdateLocationInput
>;
export type QuestRepository = CampaignRecordRepository<Quest, CreateQuestInput, UpdateQuestInput>;
