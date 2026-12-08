import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteStatus } from '../app/routeStatusHooks';
import type { CurrentUser, UpdateUserInput } from '../models/api/schema';
import {
  fieldErrorsFrom,
  formErrorFrom,
  hasFieldError,
  noFieldErrors,
  useFocusRequest,
  type FieldErrors,
  type FocusRequest,
} from './formErrors';
import { campaignListQueryKey } from './useCampaignList';
import { currentUserQueryKey, useSession } from './useSession';
import { checkUsername } from './usernameRules';

export { TOO_MANY_ATTEMPTS_MESSAGE } from './formErrors';
export const USERNAME_SAVED_MESSAGE = 'Pseudo enregistré.';
export const USERNAME_UNCHANGED_MESSAGE = 'Aucun changement à enregistrer.';
export const PROFILE_SAVE_FAILED_MESSAGE = 'Enregistrement impossible pour le moment. Réessayez.';

const PROFILE_FIELDS = ['username'] as const satisfies readonly (keyof UpdateUserInput)[];

type ProfileField = (typeof PROFILE_FIELDS)[number];
export type ProfileFocusRequest = FocusRequest<ProfileField>;

const NO_FIELD_ERRORS = noFieldErrors(PROFILE_FIELDS);
const PROFILE_ERROR_MESSAGES = { fallback: PROFILE_SAVE_FAILED_MESSAGE };

export interface ProfileScreenState {
  user: CurrentUser | null;
  username: string;
  setUsername: (username: string) => void;
  usernameError: string | null;
  formError: string | null;
  isSaving: boolean;
  focusRequest: ProfileFocusRequest | null;
  save: () => void;
}

export function useProfile(): ProfileScreenState {
  const queryClient = useQueryClient();
  const { users } = useRepositories();
  const { user } = useSession();

  const [draft, setDraft] = useState<string | null>(null);
  const [checkErrors, setCheckErrors] = useState<FieldErrors<ProfileField>>(NO_FIELD_ERRORS);
  const [statusMessage, setStatusMessage] = useState('');
  useRouteStatus(statusMessage);

  const saveMutation = useMutation({
    mutationFn: (input: UpdateUserInput) => users.updateCurrentUser(input),
    onSuccess: (updatedUser, input) => {
      queryClient.setQueryData(currentUserQueryKey, updatedUser);
      void queryClient.invalidateQueries({ queryKey: campaignListQueryKey });
      setDraft((current) => (current?.trim() === input.username ? null : current));
      setStatusMessage(USERNAME_SAVED_MESSAGE);
    },
  });

  const username = draft ?? user?.username ?? '';

  function setUsername(value: string) {
    setDraft(value);
    setStatusMessage('');
  }

  function save() {
    if (saveMutation.isPending || user === null) {
      return;
    }
    const trimmed = username.trim();
    const errors = { username: checkUsername(trimmed) };
    setCheckErrors(errors);
    if (hasFieldError(errors)) {
      saveMutation.reset();
      return;
    }
    if (trimmed === user.username) {
      saveMutation.reset();
      setDraft(null);
      setStatusMessage(USERNAME_UNCHANGED_MESSAGE);
      return;
    }
    setStatusMessage('');
    saveMutation.mutate({ username: trimmed });
  }

  const apiFieldErrors = fieldErrorsFrom(saveMutation.error, PROFILE_FIELDS);
  const focusRequest = useFocusRequest(checkErrors, saveMutation.error, PROFILE_FIELDS);

  return {
    user,
    username,
    setUsername,
    usernameError: checkErrors.username ?? apiFieldErrors.username,
    formError: formErrorFrom(saveMutation.error, PROFILE_FIELDS, PROFILE_ERROR_MESSAGES),
    isSaving: saveMutation.isPending,
    focusRequest,
    save,
  };
}
