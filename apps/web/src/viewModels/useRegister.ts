import { useState } from 'react';
import { useRepositories } from '../app/repositoriesContext';
import type { RegisterInput } from '../models/api/schema';
import { checkLength, checkRequired } from './fieldChecks';
import type { FieldErrors, FocusRequest } from './formErrors';
import {
  passwordStrength,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type PasswordStrength,
} from './passwordStrength';
import { useAuthenticationForm } from './useAuthenticationForm';
import { checkUsername } from './usernameRules';

export { TOO_MANY_ATTEMPTS_MESSAGE } from './formErrors';
export const REGISTER_FAILED_MESSAGE = 'Inscription impossible pour le moment. Réessayez.';
export const PASSWORDS_DIFFER_MESSAGE = 'Les deux mots de passe ne sont pas identiques.';
export { USERNAME_FORMAT_MESSAGE } from './usernameRules';

const REGISTER_FIELDS = [
  'username',
  'email',
  'password',
] as const satisfies readonly (keyof RegisterInput)[];

const FORM_FIELDS = [...REGISTER_FIELDS, 'confirmPassword'] as const;

type FormField = (typeof FORM_FIELDS)[number];
export type RegisterFocusRequest = FocusRequest<FormField>;

const REGISTER_ERROR_MESSAGES = { fallback: REGISTER_FAILED_MESSAGE };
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

function checkConfirmation(password: string, confirmPassword: string): string | null {
  return (
    checkRequired('confirmPassword', confirmPassword) ??
    (confirmPassword === password ? null : PASSWORDS_DIFFER_MESSAGE)
  );
}

function checkFields(input: RegisterInput, confirmPassword: string): FieldErrors<FormField> {
  return {
    username: checkUsername(input.username),
    email: checkRequired('email', input.email),
    password: checkLength('password', input.password, PASSWORD_LENGTH),
    confirmPassword: checkConfirmation(input.password, confirmPassword),
  };
}

export function useRegister(): RegisterScreenState {
  const { auth } = useRepositories();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const form = useAuthenticationForm({
    fields: FORM_FIELDS,
    apiFields: REGISTER_FIELDS,
    check: (input: RegisterInput) => checkFields(input, confirmPassword),
    send: (input: RegisterInput) => auth.register(input),
    messages: REGISTER_ERROR_MESSAGES,
  });

  return {
    username,
    setUsername,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    usernameError: form.fieldErrors.username,
    emailError: form.fieldErrors.email,
    passwordError: form.fieldErrors.password,
    confirmPasswordError: form.fieldErrors.confirmPassword,
    formError: form.formError,
    passwordStrength: passwordStrength(password),
    isSubmitting: form.isPending,
    focusRequest: form.focusRequest,
    submit: () => form.submit({ username: username.trim(), email: email.trim(), password }),
  };
}
