import { useMemo } from 'react';
import { ApiError } from '../models/repositories/ApiError';
import { describeFieldError } from './fieldErrorMessages';

/*
 * Les erreurs d'un formulaire, communes à tous les ViewModels qui envoient un formulaire
 * (connexion, inscription…). Chaque écran donne la liste de ses champs, dans l'ordre de
 * l'écran : c'est cet ordre qui choisit le champ qui reçoit le focus.
 */

export const TOO_MANY_ATTEMPTS_MESSAGE = 'Trop de tentatives, réessayez plus tard.';

/** Les statuts dont la réponse peut porter des erreurs de champ : 400 (validation), 409 (déjà utilisé). */
const FIELD_ERROR_STATUSES: readonly number[] = [400, 409];

/** Un message déjà traduit par champ, ou `null`. */
export type FieldErrors<F extends string> = Record<F, string | null>;

/** Où mettre le focus après un envoi en erreur : un champ de l'écran, ou le message du formulaire. */
export interface FocusRequest<F extends string> {
  target: F | 'form';
}

export interface FormErrorMessages {
  /** Le message quand rien de plus précis ne s'applique (réseau, erreur serveur…). */
  fallback: string;
  /** Les messages propres à l'écran, par statut (par exemple le 401 de la connexion). */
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

/**
 * Les erreurs de champ d'une réponse 400 ou 409, traduites par `describeFieldError`.
 * Un champ que l'écran ne connaît pas est ignoré ; pour un même champ, la première erreur l'emporte.
 */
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

/** Le premier champ en erreur, dans l'ordre de l'écran, sinon le message du formulaire. */
export function focusTargetFor<F extends string>(
  failure: FieldErrors<F> | Error,
  fields: readonly F[],
): F | 'form' {
  const errors = failure instanceof Error ? fieldErrorsFrom(failure, fields) : failure;
  return fields.find((field) => errors[field] !== null) ?? 'form';
}

/**
 * Le message pour tout le formulaire, ou `null`.
 *
 * Dans cet ordre : `null` si la réponse porte des erreurs de champ que l'écran affiche sous
 * ses champs ; sinon le message de l'écran pour ce statut ; sinon le message du 429 ; sinon
 * le message par défaut. Le `detail` de l'API, en anglais, n'est jamais affiché (ADR 0008).
 */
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

/**
 * La demande de focus après un envoi en erreur (WCAG 3.3.1).
 *
 * L'échec à signaler est la vérification des champs, sinon l'erreur de l'API. La demande est
 * un nouvel objet à chaque échec, même identique au précédent, et le même objet entre deux
 * échecs : la View, qui déplace le focus quand elle change, ne le reprend jamais pendant la
 * saisie. Juste après un nouvel envoi, l'ancienne erreur encore présente ne redemande pas le
 * focus, puisque son identité n'a pas changé.
 *
 * `fields` doit être une constante du module, pour garder la même identité d'un rendu à l'autre.
 */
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
