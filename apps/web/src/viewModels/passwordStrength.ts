import { characterCount, type LengthLimits } from './fieldChecks';

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_LENGTH: LengthLimits = { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH };
export const PASSWORD_HELP = `${PASSWORD_MIN_LENGTH} à ${PASSWORD_MAX_LENGTH} caractères.`;

export type PasswordStrengthLevel = 0 | 1 | 2 | 3 | 4;

export interface PasswordRequirement {
  label: string;
  isMet: boolean;
}

export interface PasswordStrength {
  level: PasswordStrengthLevel;
  label: string | null;
  requirements: PasswordRequirement[];
}

const LEVEL_LABELS: Record<Exclude<PasswordStrengthLevel, 0>, string> = {
  1: 'Faible',
  2: 'Moyen',
  3: 'Robuste',
  4: 'Très robuste',
};

export function passwordStrength(password: string): PasswordStrength {
  const requirements: PasswordRequirement[] = [
    {
      label: `${PASSWORD_MIN_LENGTH} caractères minimum`,
      isMet: characterCount(password) >= PASSWORD_MIN_LENGTH,
    },
    {
      label: 'Une majuscule et un chiffre',
      isMet: /\p{Lu}/u.test(password) && /\p{Nd}/u.test(password),
    },
    {
      label: 'Un caractère spécial',
      isMet: /[^\p{L}\p{N}\s]/u.test(password),
    },
  ];

  if (password === '') {
    return { level: 0, label: null, requirements };
  }
  const level = (1 + requirements.filter((requirement) => requirement.isMet).length) as Exclude<
    PasswordStrengthLevel,
    0
  >;
  return { level, label: LEVEL_LABELS[level], requirements };
}
