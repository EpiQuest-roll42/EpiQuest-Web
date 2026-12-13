import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import type { CampaignGmView } from '../models/api/schema';
import { CAMPAIGN_LIST_PATH } from './campaignPaths';
import { ACTION_FAILED_MESSAGE } from './campaignMembership';
import { SAVE_FAILED_MESSAGE } from './formErrors';
import { noticeState } from './navigationNotice';
import { tableKeys } from './tableQueries';
import { campaignListQueryKey } from './useCampaignList';
import {
  checkCampaignFields,
  descriptionCounter,
  type CampaignFormFocusRequest,
} from './useCreateCampaign';
import { useFormMutation } from './useFormMutation';

const SETTINGS_FIELDS = ['name', 'description'] as const;

export interface CampaignSettingsState {
  isReady: boolean;
  name: string;
  setName: (name: string) => void;
  description: string;
  setDescription: (description: string) => void;
  descriptionCounter: string;
  fieldErrors: Record<'name' | 'description', string | null>;
  formError: string | null;
  focusRequest: CampaignFormFocusRequest | null;
  save: () => void;
  isSaving: boolean;
  campaignName: string;
  remove: () => Promise<string | null>;
}

export function useCampaignSettings(): CampaignSettingsState {
  const { campaignId = '' } = useParams();
  const { campaigns } = useRepositories();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const announce = useRouteAnnouncement();
  const campaignQuery = useQuery({
    queryKey: tableKeys.campaign(campaignId),
    queryFn: () => campaigns.get(campaignId),
  });
  const campaign = campaignQuery.data?.viewerRole === 'gm' ? campaignQuery.data : null;
  const [draft, setDraft] = useState<{ name: string; description: string } | null>(null);
  const values = draft ?? {
    name: campaign?.name ?? '',
    description: campaign?.description ?? '',
  };

  const form = useFormMutation({
    fields: SETTINGS_FIELDS,
    check: checkCampaignFields,
    send: (input: { name: string; description: string }) =>
      campaigns.update(campaignId, { name: input.name, description: input.description }),
    onSuccess: (updated: CampaignGmView) => {
      queryClient.setQueryData(tableKeys.campaign(campaignId), updated);
      void queryClient.invalidateQueries({ queryKey: campaignListQueryKey });
      setDraft(null);
      announce('Réglages enregistrés.');
    },
    messages: { fallback: SAVE_FAILED_MESSAGE },
  });

  const deleteMutation = useMutation({
    mutationFn: () => campaigns.remove(campaignId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: tableKeys.campaign(campaignId) });
      queryClient.removeQueries({ queryKey: tableKeys.all(campaignId) });
      void queryClient.invalidateQueries({ queryKey: campaignListQueryKey });
      void navigate(CAMPAIGN_LIST_PATH, {
        replace: true,
        state: noticeState(`La campagne « ${campaign?.name ?? ''} » a été supprimée.`),
      });
    },
  });

  return {
    isReady: campaign !== null,
    name: values.name,
    setName: (name) => setDraft({ ...values, name }),
    description: values.description,
    setDescription: (description) => setDraft({ ...values, description }),
    descriptionCounter: descriptionCounter(values.description),
    fieldErrors: form.fieldErrors,
    formError: form.formError,
    focusRequest: form.focusRequest,
    save: () => form.submit({ name: values.name.trim(), description: values.description.trim() }),
    isSaving: form.isPending,
    campaignName: campaign?.name ?? '',
    remove: async () => {
      try {
        await deleteMutation.mutateAsync();
        return null;
      } catch {
        return ACTION_FAILED_MESSAGE;
      }
    },
  };
}
