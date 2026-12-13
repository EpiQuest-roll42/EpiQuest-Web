import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import type { CreateCampaignInput } from '../models/api/schema';
import { campaignPreparationPath } from './campaignPaths';
import { characterCount, checkLength } from './fieldChecks';
import { describeFieldError } from './fieldErrorMessages';
import { SAVE_FAILED_MESSAGE, type FocusRequest } from './formErrors';
import { noticeState } from './navigationNotice';
import { tableKeys } from './tableQueries';
import { campaignListQueryKey } from './useCampaignList';
import { useFormMutation } from './useFormMutation';

export const CAMPAIGN_NAME_HELP = 'De 3 à 60 caractères. Modifiable plus tard.';
export const CAMPAIGN_DESCRIPTION_MAX = 2000;
export const CAMPAIGN_CREATED_NOTICE =
  'Campagne créée. Son code d’invitation est prêt dans « Joueurs et invitations ».';

const CAMPAIGN_FIELDS = [
  'name',
  'description',
] as const satisfies readonly (keyof CreateCampaignInput)[];
const NAME_LENGTH = { min: 3, max: 60 };

type CampaignField = (typeof CAMPAIGN_FIELDS)[number];
type CampaignInput = Record<CampaignField, string>;
export type CampaignFormFocusRequest = FocusRequest<CampaignField>;

export function checkCampaignFields(input: CampaignInput) {
  return {
    name: checkLength('name', input.name, NAME_LENGTH),
    description:
      characterCount(input.description) > CAMPAIGN_DESCRIPTION_MAX
        ? describeFieldError({
            field: 'description',
            code: 'too_long',
            params: { max: CAMPAIGN_DESCRIPTION_MAX },
          })
        : null,
  };
}

export function descriptionCounter(description: string): string {
  return `${characterCount(description)} sur ${CAMPAIGN_DESCRIPTION_MAX} caractères.`;
}

export interface CreateCampaignState {
  name: string;
  setName: (name: string) => void;
  description: string;
  setDescription: (description: string) => void;
  descriptionCounter: string;
  fieldErrors: Record<CampaignField, string | null>;
  formError: string | null;
  isCreating: boolean;
  focusRequest: CampaignFormFocusRequest | null;
  create: () => void;
}

export function useCreateCampaign(): CreateCampaignState {
  const { campaigns } = useRepositories();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const form = useFormMutation({
    fields: CAMPAIGN_FIELDS,
    check: checkCampaignFields,
    send: (input: CampaignInput) =>
      campaigns.create({
        name: input.name,
        ...(input.description === '' ? {} : { description: input.description }),
      }),
    onSuccess: (campaign) => {
      queryClient.setQueryData(tableKeys.campaign(campaign.id), campaign);
      void queryClient.invalidateQueries({ queryKey: campaignListQueryKey });
      void navigate(campaignPreparationPath(campaign.id), {
        state: noticeState(CAMPAIGN_CREATED_NOTICE),
      });
    },
    messages: { fallback: SAVE_FAILED_MESSAGE },
  });

  return {
    name,
    setName,
    description,
    setDescription,
    descriptionCounter: descriptionCounter(description),
    fieldErrors: form.fieldErrors,
    formError: form.formError,
    isCreating: form.isPending,
    focusRequest: form.focusRequest,
    create: () => form.submit({ name: name.trim(), description: description.trim() }),
  };
}
