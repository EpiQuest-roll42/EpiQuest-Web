import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import type { CurrentUser, UpdateUserInput } from '../models/api/schema';
import { SAVE_FAILED_MESSAGE, type FocusRequest } from './formErrors';
import { campaignListQueryKey } from './useCampaignList';
import { useFormMutation } from './useFormMutation';
import { currentUserQueryKey, useSession } from './useSession';
import { checkUsername } from './usernameRules';

export { TOO_MANY_ATTEMPTS_MESSAGE } from './formErrors';
export const USERNAME_SAVED_MESSAGE = 'Pseudo enregistré.';
export const USERNAME_UNCHANGED_MESSAGE = 'Aucun changement à enregistrer.';
export const USERNAME_SAVE_FAILED_MESSAGE = SAVE_FAILED_MESSAGE;

const USERNAME_FIELDS = ['username'] as const satisfies readonly (keyof UpdateUserInput)[];

type UsernameFormField = (typeof USERNAME_FIELDS)[number];
type UsernameInput = Record<UsernameFormField, string>;
export type UsernameFocusRequest = FocusRequest<UsernameFormField>;

const USERNAME_ERROR_MESSAGES = { fallback: USERNAME_SAVE_FAILED_MESSAGE };

export interface ChangeUsernameState {
  user: CurrentUser | null;
  username: string;
  setUsername: (username: string) => void;
  usernameError: string | null;
  formError: string | null;
  isSaving: boolean;
  focusRequest: UsernameFocusRequest | null;
  saveUsername: () => void;
}

function checkFields(input: UsernameInput) {
  return { username: checkUsername(input.username) };
}

export function useChangeUsername(): ChangeUsernameState {
  const queryClient = useQueryClient();
  const { users } = useRepositories();
  const { user } = useSession();

  const [draft, setDraft] = useState<string | null>(null);
  const announce = useRouteAnnouncement();

  const form = useFormMutation({
    fields: USERNAME_FIELDS,
    check: checkFields,
    send: (input: UsernameInput) => users.updateCurrentUser(input),
    onSuccess: (updatedUser, input) => {
      queryClient.setQueryData(currentUserQueryKey, updatedUser);
      void queryClient.invalidateQueries({ queryKey: campaignListQueryKey });
      setDraft((current) => (current?.trim() === input.username ? null : current));
      announce(USERNAME_SAVED_MESSAGE);
    },
    messages: USERNAME_ERROR_MESSAGES,
  });

  const username = draft ?? user?.username ?? '';

  function setUsername(value: string) {
    setDraft(value);
    announce('');
  }

  function saveUsername() {
    if (form.isPending || user === null) {
      return;
    }
    const trimmed = username.trim();
    if (trimmed === user.username) {
      form.reset();
      setDraft(null);
      announce(USERNAME_UNCHANGED_MESSAGE);
      return;
    }
    announce('');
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
