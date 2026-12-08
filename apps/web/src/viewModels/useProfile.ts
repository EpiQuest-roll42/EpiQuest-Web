import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteStatus } from '../app/routeStatusHooks';
import type { CurrentUser, UpdateUserInput } from '../models/api/schema';
import type { FocusRequest } from './formErrors';
import { campaignListQueryKey } from './useCampaignList';
import { useFormMutation } from './useFormMutation';
import { currentUserQueryKey, useSession } from './useSession';
import { checkUsername } from './usernameRules';

export { TOO_MANY_ATTEMPTS_MESSAGE } from './formErrors';
export const USERNAME_SAVED_MESSAGE = 'Pseudo enregistré.';
export const USERNAME_UNCHANGED_MESSAGE = 'Aucun changement à enregistrer.';
export const PROFILE_SAVE_FAILED_MESSAGE = 'Enregistrement impossible pour le moment. Réessayez.';

const PROFILE_FIELDS = ['username'] as const satisfies readonly (keyof UpdateUserInput)[];

type ProfileField = (typeof PROFILE_FIELDS)[number];
type UsernameInput = Record<ProfileField, string>;
export type ProfileFocusRequest = FocusRequest<ProfileField>;

const PROFILE_ERROR_MESSAGES = { fallback: PROFILE_SAVE_FAILED_MESSAGE };

export interface ProfileScreenState {
  user: CurrentUser | null;
  username: string;
  setUsername: (username: string) => void;
  usernameError: string | null;
  formError: string | null;
  isSaving: boolean;
  focusRequest: ProfileFocusRequest | null;
  saveUsername: () => void;
}

function checkFields(input: UsernameInput) {
  return { username: checkUsername(input.username) };
}

export function useProfile(): ProfileScreenState {
  const queryClient = useQueryClient();
  const { users } = useRepositories();
  const { user } = useSession();

  const [draft, setDraft] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  useRouteStatus(statusMessage);

  const form = useFormMutation({
    fields: PROFILE_FIELDS,
    check: checkFields,
    send: (input: UsernameInput) => users.updateCurrentUser(input),
    onSuccess: (updatedUser, input) => {
      queryClient.setQueryData(currentUserQueryKey, updatedUser);
      void queryClient.invalidateQueries({ queryKey: campaignListQueryKey });
      setDraft((current) => (current?.trim() === input.username ? null : current));
      setStatusMessage(USERNAME_SAVED_MESSAGE);
    },
    messages: PROFILE_ERROR_MESSAGES,
  });

  const username = draft ?? user?.username ?? '';

  function setUsername(value: string) {
    setDraft(value);
    setStatusMessage('');
  }

  function saveUsername() {
    if (form.isPending || user === null) {
      return;
    }
    const trimmed = username.trim();
    if (trimmed === user.username) {
      form.reset();
      setDraft(null);
      setStatusMessage(USERNAME_UNCHANGED_MESSAGE);
      return;
    }
    setStatusMessage('');
    form.submit({ username: trimmed });
  }

  return {
    user,
    username,
    setUsername,
    usernameError: form.fieldErrors.username,
    formError: form.formError,
    isSaving: form.isPending,
    focusRequest: form.focusRequest,
    saveUsername,
  };
}
