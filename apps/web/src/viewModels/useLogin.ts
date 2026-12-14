import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteStatus } from '../app/routeStatusHooks';
import type { LoginInput } from '../models/api/schema';
import { checkRequired } from './fieldChecks';
import type { FieldErrors, FocusRequest } from './formErrors';
import { noticeFrom } from './navigationNotice';
import { useAuthenticationForm } from './useAuthenticationForm';
import { signOutMessageFrom } from './useEndSession';
import { signOutReasonQueryKey } from './useSession';

export { TOO_MANY_ATTEMPTS_MESSAGE } from './formErrors';
export const INVALID_CREDENTIALS_MESSAGE = 'Adresse e-mail ou mot de passe incorrect.';
export const LOGIN_FAILED_MESSAGE = 'Connexion impossible pour le moment. Réessayez.';

const LOGIN_FIELDS = ['email', 'password'] as const satisfies readonly (keyof LoginInput)[];

type LoginField = (typeof LOGIN_FIELDS)[number];
export type LoginFocusTarget = LoginField | 'form';
export type LoginFocusRequest = FocusRequest<LoginField>;

const LOGIN_ERROR_MESSAGES = {
  fallback: LOGIN_FAILED_MESSAGE,
  byStatus: { 401: INVALID_CREDENTIALS_MESSAGE },
};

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

function checkRequiredFields(input: LoginInput): FieldErrors<LoginField> {
  return {
    email: checkRequired('email', input.email),
    password: checkRequired('password', input.password),
  };
}

export function useLogin(): LoginScreenState {
  const { auth } = useRepositories();
  const location = useLocation();
  const queryClient = useQueryClient();
  useRouteStatus(signOutMessageFrom(location.state) || noticeFrom(location.state));

  useEffect(() => {
    queryClient.removeQueries({ queryKey: signOutReasonQueryKey });
  }, [queryClient]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const form = useAuthenticationForm({
    fields: LOGIN_FIELDS,
    check: checkRequiredFields,
    send: (input: LoginInput) => auth.login(input),
    messages: LOGIN_ERROR_MESSAGES,
  });

  return {
    email,
    setEmail,
    password,
    setPassword,
    emailError: form.fieldErrors.email,
    passwordError: form.fieldErrors.password,
    formError: form.formError,
    isSubmitting: form.isPending,
    focusRequest: form.focusRequest,
    submit: () => form.submit({ email: email.trim(), password }),
  };
}
