import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import type { RegisterInput } from '../models/api/schema';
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
import {
  characterCount,
  passwordStrength,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type PasswordStrength,
} from './passwordStrength';
import { getSafeReturnTo } from './returnTo';
import { currentUserQueryKey, useSession } from './useSession';

export { TOO_MANY_ATTEMPTS_MESSAGE } from './formErrors';
export const REGISTER_FAILED_MESSAGE = 'Inscription impossible pour le moment. Réessayez.';
export const PASSWORDS_DIFFER_MESSAGE = 'Les deux mots de passe ne sont pas identiques.';
export const USERNAME_FORMAT_MESSAGE = 'Uniquement des lettres sans accent, des chiffres et _.';

const USERNAME_PATTERN = /^[a-zA-Z0-9_]+$/;

const REGISTER_FIELDS = [
  'username',
  'email',
  'password',
] as const satisfies readonly (keyof RegisterInput)[];

const FORM_FIELDS = [...REGISTER_FIELDS, 'confirmPassword'] as const;

type FormField = (typeof FORM_FIELDS)[number];
export type RegisterFocusRequest = FocusRequest<FormField>;

const NO_FIELD_ERRORS = noFieldErrors(FORM_FIELDS);
const REGISTER_ERROR_MESSAGES = { fallback: REGISTER_FAILED_MESSAGE };
const USERNAME_LENGTH = { min: 3, max: 20 };
const PASSWORD_LENGTH = { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH };

export interface RegisterScreenState {
  username: string;
  setUsername: (username: string) => void;
  email: string;
  setEmail: (email: string) => void;
  password: string;
  setPassword: (password: string) => void;
  confirmPassword: string;
  setConfirmPassword: (confirmPassword: string) => void;
  usernameError: string | null;
  emailError: string | null;
  passwordError: string | null;
  confirmPasswordError: string | null;
  formError: string | null;
  passwordStrength: PasswordStrength;
  isSubmitting: boolean;
  focusRequest: RegisterFocusRequest | null;
  submit: () => void;
}

function checkLength(
  field: FormField,
  value: string,
  { min, max }: { min: number; max: number },
): string | null {
  const length = characterCount(value);
  if (length === 0) {
    return describeFieldError({ field, code: 'required' });
  }
  if (length < min) {
    return describeFieldError({ field, code: 'too_short', params: { min } });
  }
  if (length > max) {
    return describeFieldError({ field, code: 'too_long', params: { max } });
  }
  return null;
}

function checkUsername(username: string): string | null {
  const lengthError = checkLength('username', username, USERNAME_LENGTH);
  if (lengthError !== null) {
    return lengthError;
  }
  return USERNAME_PATTERN.test(username) ? null : USERNAME_FORMAT_MESSAGE;
}

function checkConfirmation(password: string, confirmPassword: string): string | null {
  if (confirmPassword === '') {
    return describeFieldError({ field: 'confirmPassword', code: 'required' });
  }
  return confirmPassword === password ? null : PASSWORDS_DIFFER_MESSAGE;
}

function checkFields(input: RegisterInput, confirmPassword: string): FieldErrors<FormField> {
  return {
    username: checkUsername(input.username),
    email: input.email === '' ? describeFieldError({ field: 'email', code: 'required' }) : null,
    password: checkLength('password', input.password, PASSWORD_LENGTH),
    confirmPassword: checkConfirmation(input.password, confirmPassword),
  };
}

export function useRegister(): RegisterScreenState {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { auth } = useRepositories();
  const { isAuthenticated, error: sessionError } = useSession();
  const returnTo = getSafeReturnTo(location.state);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [checkErrors, setCheckErrors] = useState<FieldErrors<FormField>>(NO_FIELD_ERRORS);

  const registerMutation = useMutation({
    mutationFn: (input: RegisterInput) => auth.register(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: currentUserQueryKey }),
  });

  useEffect(() => {
    if (isAuthenticated) {
      void navigate(returnTo, { replace: true });
    }
  }, [isAuthenticated, navigate, returnTo]);

  function submit() {
    if (registerMutation.isPending) {
      return;
    }
    const input: RegisterInput = { username: username.trim(), email: email.trim(), password };
    const errors = checkFields(input, confirmPassword);
    setCheckErrors(errors);
    if (hasFieldError(errors)) {
      registerMutation.reset();
      return;
    }
    registerMutation.mutate(input);
  }

  const apiFieldErrors = fieldErrorsFrom(registerMutation.error, REGISTER_FIELDS);
  const focusRequest = useFocusRequest(checkErrors, registerMutation.error, FORM_FIELDS);

  return {
    username,
    setUsername,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    usernameError: checkErrors.username ?? apiFieldErrors.username,
    emailError: checkErrors.email ?? apiFieldErrors.email,
    passwordError: checkErrors.password ?? apiFieldErrors.password,
    confirmPasswordError: checkErrors.confirmPassword,
    formError:
      formErrorFrom(registerMutation.error, REGISTER_FIELDS, REGISTER_ERROR_MESSAGES) ??
      sessionError,
    passwordStrength: passwordStrength(password),
    isSubmitting: registerMutation.isPending,
    focusRequest,
    submit,
  };
}
