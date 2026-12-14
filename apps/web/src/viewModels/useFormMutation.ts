import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  fieldErrorsFrom,
  formErrorFrom,
  hasFieldError,
  noFieldErrors,
  useFocusRequest,
  type FieldErrors,
  type FocusRequest,
  type FormErrorMessages,
} from './formErrors';

export interface FormMutationOptions<F extends string, Input, Result> {
  fields: readonly F[];
  apiFields?: readonly F[];
  check: (input: Input) => FieldErrors<F>;
  send: (input: Input) => Promise<Result>;
  onSuccess?: (result: Result, input: Input) => unknown;
  messages: FormErrorMessages;
}

export interface FormMutation<F extends string, Input> {
  submit: (input: Input) => void;
  reset: () => void;
  fieldErrors: FieldErrors<F>;
  formError: string | null;
  isPending: boolean;
  focusRequest: FocusRequest<F> | null;
}

export function useFormMutation<F extends string, Input, Result>({
  fields,
  apiFields = fields,
  check,
  send,
  onSuccess,
  messages,
}: FormMutationOptions<F, Input, Result>): FormMutation<F, Input> {
  const [checkErrors, setCheckErrors] = useState(() => noFieldErrors(fields));
  const mutation = useMutation({ mutationFn: send, onSuccess });

  function submit(input: Input) {
    if (mutation.isPending) {
      return;
    }
    const errors = check(input);
    setCheckErrors(errors);
    if (hasFieldError(errors)) {
      mutation.reset();
      return;
    }
    mutation.mutate(input);
  }

  function reset() {
    setCheckErrors(noFieldErrors(fields));
    mutation.reset();
  }

  const apiFieldErrors: Partial<FieldErrors<F>> = fieldErrorsFrom(mutation.error, apiFields);
  const fieldErrors = noFieldErrors(fields);
  for (const field of fields) {
    fieldErrors[field] = checkErrors[field] ?? apiFieldErrors[field] ?? null;
  }
  const focusRequest = useFocusRequest(checkErrors, mutation.error, fields);

  return {
    submit,
    reset,
    fieldErrors,
    formError: formErrorFrom(mutation.error, apiFields, messages),
    isPending: mutation.isPending,
    focusRequest,
  };
}
