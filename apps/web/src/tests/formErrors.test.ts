import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Problem } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import {
  fieldErrorsFrom,
  focusTargetFor,
  formErrorFrom,
  hasFieldError,
  noFieldErrors,
  TOO_MANY_ATTEMPTS_MESSAGE,
  useFocusRequest,
  type FieldErrors,
} from '../viewModels/formErrors';

// L'ordre d'un écran d'inscription : c'est lui qui choisit le champ du focus.
const FIELDS = ['username', 'email', 'password'] as const;
type Field = (typeof FIELDS)[number];

const MESSAGES = { fallback: 'Inscription impossible pour le moment.' };

function apiError(status: number, errors?: Problem['errors']): ApiError {
  return new ApiError({
    type: '/problems/test',
    title: 'Test',
    status,
    ...(errors ? { errors } : {}),
  });
}

describe('form errors', () => {
  it('starts with no error on any field', () => {
    const errors = noFieldErrors(FIELDS);

    expect(errors).toEqual({ username: null, email: null, password: null });
    expect(hasFieldError(errors)).toBe(false);
    expect(hasFieldError({ ...errors, email: 'Ce champ est obligatoire.' })).toBe(true);
  });

  it.each([400, 409])('translates the field errors of a %i', (status) => {
    const error = apiError(status, [{ field: 'username', code: 'already_taken' }]);

    expect(fieldErrorsFrom(error, FIELDS)).toEqual({
      username: 'Ce pseudo est déjà utilisé.',
      email: null,
      password: null,
    });
  });

  it('ignores the fields the screen does not show, and keeps the first error of a field', () => {
    const error = apiError(400, [
      { field: 'avatar', code: 'too_long' },
      { field: 'password', code: 'too_short', params: { min: 12 } },
      { field: 'password', code: 'too_long', params: { max: 128 } },
    ]);

    expect(fieldErrorsFrom(error, FIELDS)).toEqual({
      username: null,
      email: null,
      password: 'Au moins 12 caractères.',
    });
  });

  it('finds no field error outside a 400 or a 409, nor in a network error', () => {
    const unauthorized = apiError(401, [{ field: 'email', code: 'required' }]);

    expect(hasFieldError(fieldErrorsFrom(unauthorized, FIELDS))).toBe(false);
    expect(hasFieldError(fieldErrorsFrom(new TypeError('Failed to fetch'), FIELDS))).toBe(false);
    expect(hasFieldError(fieldErrorsFrom(null, FIELDS))).toBe(false);
  });

  it('puts the focus on the first field in error, in the order of the screen', () => {
    const errors: FieldErrors<Field> = {
      username: null,
      email: 'Cette adresse e-mail est déjà utilisée.',
      password: 'Au moins 12 caractères.',
    };

    expect(focusTargetFor(errors, FIELDS)).toBe('email');
    expect(focusTargetFor(errors, ['password', 'email'] as const)).toBe('password');
  });

  it('puts the focus on the form message when no field is in error', () => {
    expect(focusTargetFor(apiError(429), FIELDS)).toBe('form');
    expect(focusTargetFor(apiError(409, [{ field: 'email', code: 'already_taken' }]), FIELDS)).toBe(
      'email',
    );
  });

  it('shows no form message when the errors are shown under the fields', () => {
    const conflict = apiError(409, [{ field: 'email', code: 'already_taken' }]);

    expect(formErrorFrom(conflict, FIELDS, MESSAGES)).toBeNull();
    expect(formErrorFrom(null, FIELDS, MESSAGES)).toBeNull();
  });

  it('uses the message of the screen for its status, then the 429 message, then the fallback', () => {
    const byStatus = { 401: 'Adresse e-mail ou mot de passe incorrect.' };

    expect(formErrorFrom(apiError(401), FIELDS, { ...MESSAGES, byStatus })).toBe(byStatus[401]);
    expect(formErrorFrom(apiError(429), FIELDS, MESSAGES)).toBe(TOO_MANY_ATTEMPTS_MESSAGE);
    expect(formErrorFrom(apiError(400), FIELDS, MESSAGES)).toBe(MESSAGES.fallback);
    expect(formErrorFrom(apiError(500), FIELDS, MESSAGES)).toBe(MESSAGES.fallback);
    expect(formErrorFrom(new TypeError('Failed to fetch'), FIELDS, MESSAGES)).toBe(
      MESSAGES.fallback,
    );
  });

  it('never shows the technical detail of the API', () => {
    const error = new ApiError({
      type: '/problems/test',
      title: 'Internal Server Error',
      status: 500,
      detail: 'Database connection refused at 10.0.0.3',
    });

    expect(formErrorFrom(error, FIELDS, MESSAGES)).toBe(MESSAGES.fallback);
  });
});

describe('useFocusRequest', () => {
  it('asks for no focus without a failure, then a new request at each failure', () => {
    const none = noFieldErrors(FIELDS);
    const { result, rerender } = renderHook(
      ({ checkErrors, error }: { checkErrors: FieldErrors<Field>; error: Error | null }) =>
        useFocusRequest(checkErrors, error, FIELDS),
      { initialProps: { checkErrors: none, error: null as Error | null } },
    );
    expect(result.current).toBeNull();

    const first = apiError(409, [{ field: 'username', code: 'already_taken' }]);
    rerender({ checkErrors: none, error: first });
    const request = result.current;
    expect(request).toEqual({ target: 'username' });

    rerender({ checkErrors: none, error: first });
    expect(result.current).toBe(request);

    rerender({
      checkErrors: none,
      error: apiError(409, [{ field: 'username', code: 'already_taken' }]),
    });
    expect(result.current).toEqual(request);
    expect(result.current).not.toBe(request);
  });

  it('prefers the check made before sending to a previous API error', () => {
    const { result } = renderHook(() =>
      useFocusRequest(
        { username: null, email: null, password: 'Ce champ est obligatoire.' },
        apiError(429),
        FIELDS,
      ),
    );

    expect(result.current).toEqual({ target: 'password' });
  });
});
