import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import type { LoginInput } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import { describeFieldError } from './fieldErrorMessages';
import { currentUserQueryKey, useSession } from './useSession';

export const INVALID_CREDENTIALS_MESSAGE = 'Adresse e-mail ou mot de passe incorrect.';
export const TOO_MANY_ATTEMPTS_MESSAGE = 'Trop de tentatives, réessayez plus tard.';
export const LOGIN_FAILED_MESSAGE = 'Connexion impossible pour le moment. Réessayez.';

type LoginField = keyof LoginInput;
type FieldErrors = Record<LoginField, string | null>;

const NO_FIELD_ERRORS: FieldErrors = { email: null, password: null };

export type LoginFocusTarget = 'email' | 'password' | 'form';

export interface LoginFocusRequest {
  target: LoginFocusTarget;
}

export interface LoginScreenState {
  email: string;
  setEmail: (email: string) => void;
  password: string;
  setPassword: (password: string) => void;
  emailError: string | null;
  passwordError: string | null;
  formError: string | null;
  isSubmitting: boolean;
  focusRequest: LoginFocusRequest | null;
  submit: () => void;
}

function getSafeReturnTo(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('returnTo' in state)) {
    return '/campagnes';
  }
  const returnTo = state.returnTo;
  if (typeof returnTo !== 'string') {
    return '/campagnes';
  }

  try {
    const target = new URL(returnTo, window.location.origin);
    if (target.origin !== window.location.origin) {
      return '/campagnes';
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/campagnes';
  }
}

function checkRequiredFields(input: LoginInput): FieldErrors {
  return {
    email:
      input.email.trim() === '' ? describeFieldError({ field: 'email', code: 'required' }) : null,
    password:
      input.password === '' ? describeFieldError({ field: 'password', code: 'required' }) : null,
  };
}

function fieldErrorsFrom(error: unknown): FieldErrors {
  if (!(error instanceof ApiError) || error.problem.status !== 400) {
    return NO_FIELD_ERRORS;
  }
  const errors = { ...NO_FIELD_ERRORS };
  for (const fieldError of error.problem.errors ?? []) {
    if (
      (fieldError.field === 'email' || fieldError.field === 'password') &&
      !errors[fieldError.field]
    ) {
      errors[fieldError.field] = describeFieldError(fieldError);
    }
  }
  return errors;
}

function hasFieldError(errors: FieldErrors): boolean {
  return errors.email !== null || errors.password !== null;
}

function focusTargetFor(failure: FieldErrors | Error): LoginFocusTarget {
  const fields = failure instanceof Error ? fieldErrorsFrom(failure) : failure;
  if (fields.email) {
    return 'email';
  }
  if (fields.password) {
    return 'password';
  }
  return 'form';
}

function formErrorFrom(error: unknown): string | null {
  if (error === null) {
    return null;
  }
  if (error instanceof ApiError) {
    switch (error.problem.status) {
      case 400: {
        const fields = fieldErrorsFrom(error);
        return fields.email || fields.password ? null : LOGIN_FAILED_MESSAGE;
      }
      case 401:
        return INVALID_CREDENTIALS_MESSAGE;
      case 429:
        return TOO_MANY_ATTEMPTS_MESSAGE;
    }
  }
  return LOGIN_FAILED_MESSAGE;
}

export function useLogin(): LoginScreenState {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session } = useRepositories();
  const { isAuthenticated, error: sessionError } = useSession();
  const returnTo = getSafeReturnTo(location.state);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checkErrors, setCheckErrors] = useState<FieldErrors>(NO_FIELD_ERRORS);

  const loginMutation = useMutation({
    mutationFn: (input: LoginInput) => session.login(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: currentUserQueryKey }),
  });

  useEffect(() => {
    if (isAuthenticated) {
      void navigate(returnTo, { replace: true });
    }
  }, [isAuthenticated, navigate, returnTo]);

  function submit() {
    if (loginMutation.isPending) {
      return;
    }
    const input: LoginInput = { email: email.trim(), password };
    const errors = checkRequiredFields(input);
    setCheckErrors(errors);
    if (hasFieldError(errors)) {
      loginMutation.reset();
      return;
    }
    loginMutation.mutate(input);
  }

  const apiFieldErrors = fieldErrorsFrom(loginMutation.error);
  const failure = hasFieldError(checkErrors) ? checkErrors : loginMutation.error;
  const focusRequest = useMemo<LoginFocusRequest | null>(
    () => (failure === null ? null : { target: focusTargetFor(failure) }),
    [failure],
  );

  return {
    email,
    setEmail,
    password,
    setPassword,
    emailError: checkErrors.email ?? apiFieldErrors.email,
    passwordError: checkErrors.password ?? apiFieldErrors.password,
    formError: formErrorFrom(loginMutation.error) ?? sessionError,
    isSubmitting: loginMutation.isPending,
    focusRequest,
    submit,
  };
}
