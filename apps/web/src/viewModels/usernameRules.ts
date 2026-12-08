import { describeFieldError } from './fieldErrorMessages';
import { characterCount } from './passwordStrength';

export const USERNAME_HELP = '3 à 20 caractères : lettres sans accent, chiffres et _.';
export const USERNAME_FORMAT_MESSAGE = 'Uniquement des lettres sans accent, des chiffres et _.';

const USERNAME_PATTERN = /^[a-zA-Z0-9_]+$/;
const USERNAME_LENGTH = { min: 3, max: 20 };

export function checkUsername(username: string): string | null {
  const length = characterCount(username);
  if (length === 0) {
    return describeFieldError({ field: 'username', code: 'required' });
  }
  if (length < USERNAME_LENGTH.min) {
    return describeFieldError({
      field: 'username',
      code: 'too_short',
      params: { min: USERNAME_LENGTH.min },
    });
  }
  if (length > USERNAME_LENGTH.max) {
    return describeFieldError({
      field: 'username',
      code: 'too_long',
      params: { max: USERNAME_LENGTH.max },
    });
  }
  return USERNAME_PATTERN.test(username) ? null : USERNAME_FORMAT_MESSAGE;
}
