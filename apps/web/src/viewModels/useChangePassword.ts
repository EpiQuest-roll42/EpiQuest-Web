import { useState } from 'react';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import type { ChangePasswordInput } from '../models/api/schema';
import { checkLength, checkRequired } from './fieldChecks';
import { SAVE_FAILED_MESSAGE, type FieldErrors, type FocusRequest } from './formErrors';
import { PASSWORD_LENGTH } from './passwordStrength';
import { useFormMutation } from './useFormMutation';

export const PASSWORD_CHANGED_MESSAGE = 'Mot de passe modifié. Vos autres sessions sont fermées.';

const PASSWORD_FIELDS = [
  'currentPassword',
  'newPassword',
] as const satisfies readonly (keyof ChangePasswordInput)[];

type PasswordField = (typeof PASSWORD_FIELDS)[number];

const PASSWORD_ERROR_MESSAGES = { fallback: SAVE_FAILED_MESSAGE };

export interface ChangePasswordState {
  currentPassword: string;
  setCurrentPassword: (password: string) => void;
  newPassword: string;
  setNewPassword: (password: string) => void;
  currentPasswordError: string | null;
  newPasswordError: string | null;
  formError: string | null;
  isSaving: boolean;
  focusRequest: FocusRequest<PasswordField> | null;
  save: () => void;
}

function checkFields(input: ChangePasswordInput): FieldErrors<PasswordField> {
  return {
    currentPassword: checkRequired('currentPassword', input.currentPassword),
    newPassword: checkLength('newPassword', input.newPassword, PASSWORD_LENGTH),
  };
}

export function useChangePassword(): ChangePasswordState {
  const { users } = useRepositories();
  const announce = useRouteAnnouncement();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const form = useFormMutation({
    fields: PASSWORD_FIELDS,
    check: checkFields,
    send: (input: ChangePasswordInput) => users.changePassword(input),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      announce(PASSWORD_CHANGED_MESSAGE);
    },
    messages: PASSWORD_ERROR_MESSAGES,
  });

  function typing(set: (password: string) => void) {
    return (password: string) => {
      set(password);
      announce('');
    };
  }

  return {
    currentPassword,
    setCurrentPassword: typing(setCurrentPassword),
    newPassword,
    setNewPassword: typing(setNewPassword),
    currentPasswordError: form.fieldErrors.currentPassword,
    newPasswordError: form.fieldErrors.newPassword,
    formError: form.formError,
    isSaving: form.isPending,
    focusRequest: form.focusRequest,
    save: () => form.submit({ currentPassword, newPassword }),
  };
}
