import { useState } from 'react';
import { useRepositories } from '../app/repositoriesContext';
import type { DeleteAccountInput } from '../models/api/schema';
import { checkRequired } from './fieldChecks';
import type { FocusRequest } from './formErrors';
import { useEndSession } from './useEndSession';
import { useFormDialog } from './useFormDialog';
import { useFormMutation } from './useFormMutation';

export const DELETE_FAILED_MESSAGE = 'Suppression impossible pour le moment. Réessayez.';

const DELETE_FIELDS = ['currentPassword'] as const satisfies readonly (keyof DeleteAccountInput)[];

type DeleteField = (typeof DELETE_FIELDS)[number];

const DELETE_ERROR_MESSAGES = { fallback: DELETE_FAILED_MESSAGE };

export interface DeleteAccountState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  currentPassword: string;
  setCurrentPassword: (password: string) => void;
  currentPasswordError: string | null;
  formError: string | null;
  isDeleting: boolean;
  focusRequest: FocusRequest<DeleteField> | null;
  deleteAccount: () => void;
}

export function useDeleteAccount(): DeleteAccountState {
  const { users } = useRepositories();
  const endSession = useEndSession();
  const [currentPassword, setCurrentPassword] = useState('');

  const form = useFormMutation({
    fields: DELETE_FIELDS,
    check: (input: DeleteAccountInput) => ({
      currentPassword: checkRequired('currentPassword', input.currentPassword),
    }),
    send: (input: DeleteAccountInput) => users.deleteAccount(input),
    onSuccess: () => {
      dialog.finish();
      endSession('account-deleted');
    },
    messages: DELETE_ERROR_MESSAGES,
  });

  const dialog = useFormDialog({
    isPending: form.isPending,
    onOpen: () => {
      form.reset();
      setCurrentPassword('');
    },
  });

  return {
    isOpen: dialog.isOpen,
    open: dialog.open,
    close: dialog.close,
    currentPassword,
    setCurrentPassword,
    currentPasswordError: form.fieldErrors.currentPassword,
    formError: form.formError,
    isDeleting: form.isPending,
    focusRequest: form.focusRequest,
    deleteAccount: () => form.submit({ currentPassword }),
  };
}
