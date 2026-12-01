import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import type { LoginInput } from '../models/api/schema';
import { describeFieldError } from './fieldErrorMessages';
import {
  fieldErrorsFrom,
  formErrorFrom,
  hasFieldError,
  noFieldErrors,
  useFocusRequest,
  type FieldErrors,
  type FocusRequest,
} from './formErrors';
import { getSafeReturnTo } from './returnTo';
import { currentUserQueryKey, useSession } from './useSession';

export { TOO_MANY_ATTEMPTS_MESSAGE } from './formErrors';
export const INVALID_CREDENTIALS_MESSAGE = 'Adresse e-mail ou mot de passe incorrect.';
export const LOGIN_FAILED_MESSAGE = 'Connexion impossible pour le moment. Réessayez.';

const LOGIN_FIELDS = ['email', 'password'] as const satisfies readonly (keyof LoginInput)[];

type LoginField = (typeof LOGIN_FIELDS)[number];
export type LoginFocusTarget = LoginField | 'form';
export type LoginFocusRequest = FocusRequest<LoginField>;

const NO_FIELD_ERRORS = noFieldErrors(LOGIN_FIELDS);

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
    email:
      input.email.trim() === '' ? describeFieldError({ field: 'email', code: 'required' }) : null,
    password:
      input.password === '' ? describeFieldError({ field: 'password', code: 'required' }) : null,
  };
}

export function useLogin(): LoginScreenState {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { auth } = useRepositories();
  const { isAuthenticated, error: sessionError } = useSession();
  const returnTo = getSafeReturnTo(location.state);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checkErrors, setCheckErrors] = useState<FieldErrors<LoginField>>(NO_FIELD_ERRORS);

  const loginMutation = useMutation({
    mutationFn: (input: LoginInput) => auth.login(input),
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

  const apiFieldErrors = fieldErrorsFrom(loginMutation.error, LOGIN_FIELDS);
  const focusRequest = useFocusRequest(checkErrors, loginMutation.error, LOGIN_FIELDS);

  return {
    email,
    setEmail,
    password,
    setPassword,
    emailError: checkErrors.email ?? apiFieldErrors.email,
    passwordError: checkErrors.password ?? apiFieldErrors.password,
    formError:
      formErrorFrom(loginMutation.error, LOGIN_FIELDS, LOGIN_ERROR_MESSAGES) ?? sessionError,
    isSubmitting: loginMutation.isPending,
    focusRequest,
    submit,
  };
}
