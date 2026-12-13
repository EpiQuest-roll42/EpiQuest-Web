import type {
  CreateDocumentInput,
  DocumentGm,
  DocumentListView,
  ParameterCampaignId,
  ParameterCursor,
  ParameterDocumentId,
  ParameterLimit,
  SceneGmView,
  ShowDocumentInput,
  UpdateDocumentInput,
} from '../api/schema';

export interface DocumentRepository {
  listDocuments(
    campaignId: ParameterCampaignId,
    params?: { cursor?: ParameterCursor; limit?: ParameterLimit },
  ): Promise<DocumentListView>;
  createDocument(campaignId: ParameterCampaignId, input: CreateDocumentInput): Promise<DocumentGm>;
  updateDocument(documentId: ParameterDocumentId, input: UpdateDocumentInput): Promise<DocumentGm>;
  deleteDocument(documentId: ParameterDocumentId): Promise<void>;
  revealDocument(documentId: ParameterDocumentId): Promise<DocumentGm>;
  hideDocument(documentId: ParameterDocumentId): Promise<DocumentGm>;
  showDocumentOnDisplay(
    campaignId: ParameterCampaignId,
    input: ShowDocumentInput,
  ): Promise<SceneGmView>;
}
