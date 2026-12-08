import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import type { InvitationPreview, JoinCampaignInput } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { campaignPath } from './campaignPaths';
import { formErrorFrom, type FocusRequest } from './formErrors';
import { campaignListQueryKey } from './useCampaignList';
import { INVITATION_CODE_REQUIRED_MESSAGE, invitationCodeFrom } from './useInvitationCodeForm';

export { INVITATION_CODE_REQUIRED_MESSAGE } from './useInvitationCodeForm';
export const INVITATION_CODE_FORMAT_MESSAGE =
  "Ce code n'a pas le bon format : 10 lettres ou chiffres (sans I, L, O ni U), par exemple 7KQ2M-9XMAT.";
export const INVITATION_NOT_FOUND_MESSAGE =
  'Ce code est inconnu ou a expiré. Demande un nouveau lien à ton MJ.';
export const ALREADY_MEMBER_MESSAGE = 'Tu fais déjà partie de cette campagne.';
export const LOOKUP_FAILED_MESSAGE = 'Vérification impossible pour le moment. Réessaie.';
export const JOIN_FAILED_MESSAGE = 'Impossible de rejoindre la campagne pour le moment. Réessaie.';
export const PREVIEW_STEP_MESSAGE = 'Code vérifié : vérifie la campagne avant de la rejoindre.';
export const CODE_STEP_MESSAGE = "Retour à la saisie du code d'invitation.";

const INVITATION_CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/;

const NO_FIELDS = [] as const;

const LOOKUP_ERROR_MESSAGES = { fallback: LOOKUP_FAILED_MESSAGE };

const JOIN_ERROR_MESSAGES = {
  fallback: JOIN_FAILED_MESSAGE,
  byStatus: {
    400: INVITATION_CODE_FORMAT_MESSAGE,
    404: INVITATION_NOT_FOUND_MESSAGE,
    409: ALREADY_MEMBER_MESSAGE,
  },
};

export type JoinCampaignFocusRequest = FocusRequest<'invitationCode'>;

export interface JoinCampaignScreenState {
  invitationCode: string;
  setInvitationCode: (invitationCode: string) => void;
  invitationCodeError: string | null;
  formError: string | null;
  preview: InvitationPreview | null;
  isChecking: boolean;
  isJoining: boolean;
  focusRequest: JoinCampaignFocusRequest | null;
  statusMessage: string;
  check: () => void;
  join: () => void;
  cancel: () => void;
}

export function normalizeInvitationCode(input: string): string {
  const compact = invitationCodeFrom(input).replace(/\s+/g, '').toUpperCase();
  return /^[0-9A-Z]{10}$/.test(compact) ? `${compact.slice(0, 5)}-${compact.slice(5)}` : compact;
}

export function isInvitationCode(code: string): boolean {
  return INVITATION_CODE_PATTERN.test(code);
}

function checkInvitationCode(code: string): string | null {
  if (code === '') {
    return INVITATION_CODE_REQUIRED_MESSAGE;
  }
  return isInvitationCode(code) ? null : INVITATION_CODE_FORMAT_MESSAGE;
}

function lookupCodeErrorFrom(error: Error | null): string | null {
  if (!(error instanceof ApiError)) {
    return null;
  }
  switch (error.problem.status) {
    case 400:
      return INVITATION_CODE_FORMAT_MESSAGE;
    case 404:
      return INVITATION_NOT_FOUND_MESSAGE;
    default:
      return null;
  }
}

export function useJoinCampaign(): JoinCampaignScreenState {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { campaigns } = useRepositories();

  const [invitationCode, setInvitationCode] = useState(() =>
    normalizeInvitationCode(hash.slice(1)),
  );
  const [checkError, setCheckError] = useState<{ message: string } | null>(null);
  const [hasReturnedToCode, setHasReturnedToCode] = useState(false);

  const lookupMutation = useMutation({
    mutationFn: (code: string) => campaigns.lookupInvitation(code),
  });

  const joinMutation = useMutation({
    mutationFn: (input: JoinCampaignInput) => campaigns.join(input),
    onSuccess: (campaign) => {
      void queryClient.invalidateQueries({ queryKey: campaignListQueryKey });
      void navigate(campaignPath(campaign.id), { replace: true });
    },
  });

  const preview = lookupMutation.data ?? null;
  const lookupCodeError = lookupCodeErrorFrom(lookupMutation.error);

  const focusRequest = useMemo<JoinCampaignFocusRequest | null>(() => {
    if (checkError !== null) {
      return { target: 'invitationCode' };
    }
    if (lookupMutation.error !== null) {
      return {
        target: lookupCodeErrorFrom(lookupMutation.error) === null ? 'form' : 'invitationCode',
      };
    }
    return joinMutation.error === null ? null : { target: 'form' };
  }, [checkError, lookupMutation.error, joinMutation.error]);

  function check() {
    if (lookupMutation.isPending) {
      return;
    }
    const code = normalizeInvitationCode(invitationCode);
    const message = checkInvitationCode(code);
    setInvitationCode(code);
    setCheckError(message === null ? null : { message });
    joinMutation.reset();
    if (message !== null) {
      lookupMutation.reset();
      return;
    }
    lookupMutation.mutate(code);
  }

  function join() {
    const code = lookupMutation.variables;
    if (preview === null || code === undefined || joinMutation.isPending) {
      return;
    }
    joinMutation.mutate({ code });
  }

  function cancel() {
    if (joinMutation.isPending) {
      return;
    }
    joinMutation.reset();
    lookupMutation.reset();
    setHasReturnedToCode(true);
  }

  let formError: string | null;
  if (preview !== null) {
    formError = formErrorFrom(joinMutation.error, NO_FIELDS, JOIN_ERROR_MESSAGES);
  } else if (lookupCodeError === null) {
    formError = formErrorFrom(lookupMutation.error, NO_FIELDS, LOOKUP_ERROR_MESSAGES);
  } else {
    formError = null;
  }

  let statusMessage = '';
  if (preview !== null) {
    statusMessage = PREVIEW_STEP_MESSAGE;
  } else if (hasReturnedToCode) {
    statusMessage = CODE_STEP_MESSAGE;
  }

  return {
    invitationCode,
    setInvitationCode,
    invitationCodeError: checkError?.message ?? lookupCodeError,
    formError,
    preview,
    isChecking: lookupMutation.isPending,
    isJoining: joinMutation.isPending,
    focusRequest,
    statusMessage,
    check,
    join,
    cancel,
  };
}
