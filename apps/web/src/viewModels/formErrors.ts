import { useMemo } from 'react';
import { ApiError } from '../models/repositories/ApiError';
import { describeFieldError } from './fieldErrorMessages';

export const TOO_MANY_ATTEMPTS_MESSAGE = 'Trop de tentatives, réessayez plus tard.';
export const SAVE_FAILED_MESSAGE = 'Enregistrement impossible pour le moment. Réessayez.';

const FIELD_ERROR_STATUSES: readonly number[] = [400, 409];

export type FieldErrors<F extends string> = Record<F, string | null>;

export interface FocusRequest<F extends string> {
  target: F | 'form';
}

export interface FormErrorMessages {
  fallback: string;
  byStatus?: Partial<Record<number, string>>;
}

function isField<F extends string>(value: string, fields: readonly F[]): value is F {
  return (fields as readonly string[]).includes(value);
}

export function noFieldErrors<F extends string>(fields: readonly F[]): FieldErrors<F> {
  return Object.fromEntries(fields.map((field) => [field, null])) as FieldErrors<F>;
}

export function hasFieldError<F extends string>(errors: FieldErrors<F>): boolean {
  return Object.values<string | null>(errors).some((error) => error !== null);
}

export function fieldErrorsFrom<F extends string>(
  error: unknown,
  fields: readonly F[],
): FieldErrors<F> {
  const errors = noFieldErrors(fields);
  if (!(error instanceof ApiError) || !FIELD_ERROR_STATUSES.includes(error.problem.status)) {
    return errors;
  }
  for (const fieldError of error.problem.errors ?? []) {
    if (isField(fieldError.field, fields) && errors[fieldError.field] === null) {
      errors[fieldError.field] = describeFieldError(fieldError);
    }
  }
  return errors;
}

export function focusTargetFor<F extends string>(
  failure: FieldErrors<F> | Error,
  fields: readonly F[],
): F | 'form' {
  const errors = failure instanceof Error ? fieldErrorsFrom(failure, fields) : failure;
  return fields.find((field) => errors[field] !== null) ?? 'form';
}

export function formErrorFrom<F extends string>(
  error: unknown,
  fields: readonly F[],
  { fallback, byStatus = {} }: FormErrorMessages,
): string | null {
  if (error === null) {
    return null;
  }
  if (error instanceof ApiError) {
    const status = error.problem.status;
    if (FIELD_ERROR_STATUSES.includes(status) && hasFieldError(fieldErrorsFrom(error, fields))) {
      return null;
    }
    const screenMessage = byStatus[status];
    if (screenMessage !== undefined) {
      return screenMessage;
    }
    if (status === 429) {
      return TOO_MANY_ATTEMPTS_MESSAGE;
    }
  }
  return fallback;
}

export function useFocusRequest<F extends string>(
  checkErrors: FieldErrors<F>,
  apiError: Error | null,
  fields: readonly F[],
): FocusRequest<F> | null {
  const failure = hasFieldError(checkErrors) ? checkErrors : apiError;
  return useMemo(
    () => (failure === null ? null : { target: focusTargetFor(failure, fields) }),
    [failure, fields],
  );
}
