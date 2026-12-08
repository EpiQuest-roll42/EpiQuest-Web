import { checkLength } from './fieldChecks';

export const USERNAME_HELP = '3 à 20 caractères : lettres sans accent, chiffres et _.';
export const USERNAME_FORMAT_MESSAGE = 'Uniquement des lettres sans accent, des chiffres et _.';

const USERNAME_PATTERN = /^[a-zA-Z0-9_]+$/;
const USERNAME_LENGTH = { min: 3, max: 20 };

export function checkUsername(username: string): string | null {
  return (
    checkLength('username', username, USERNAME_LENGTH) ??
    (USERNAME_PATTERN.test(username) ? null : USERNAME_FORMAT_MESSAGE)
  );
}
