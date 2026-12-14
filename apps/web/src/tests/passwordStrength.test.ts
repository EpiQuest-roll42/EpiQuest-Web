import { describe, expect, it } from 'vitest';
import { characterCount } from '../viewModels/fieldChecks';
import { passwordStrength } from '../viewModels/passwordStrength';

function metRequirements(password: string): boolean[] {
  return passwordStrength(password).requirements.map((requirement) => requirement.isMet);
}

describe('passwordStrength', () => {
  it('shows an empty gauge for an empty password', () => {
    expect(passwordStrength('')).toMatchObject({ level: 0, label: null });
    expect(metRequirements('')).toEqual([false, false, false]);
  });

  it.each([
    ['abc', 1, 'Faible'],
    ['motdepasse12', 2, 'Moyen'],
    ['MotDePasse12', 3, 'Robuste'],
    ['MotDePasse12!', 4, 'Très robuste'],
  ] as const)('rates %s at level %i, %s', (password, level, label) => {
    expect(passwordStrength(password)).toMatchObject({ level, label });
  });

  it('names its three requirements, starting with the length of the contract', () => {
    expect(passwordStrength('').requirements.map((requirement) => requirement.label)).toEqual([
      '12 caractères minimum',
      'Une majuscule et un chiffre',
      'Un caractère spécial',
    ]);
  });

  it('needs both an uppercase letter and a digit for the second requirement', () => {
    expect(metRequirements('Majuscule')[1]).toBe(false);
    expect(metRequirements('chiffre1')[1]).toBe(false);
    expect(metRequirements('Chiffre1')[1]).toBe(true);
  });

  it('accepts accented capitals and any punctuation or symbol', () => {
    expect(metRequirements('Élan2')[1]).toBe(true);
    expect(metRequirements('a-b')[2]).toBe(true);
    expect(metRequirements('dragon🐉')[2]).toBe(true);
  });

  it('does not count a space as a special character', () => {
    expect(metRequirements('une phrase de passe')[2]).toBe(false);
  });

  it('counts the length in characters, as the contract does, not in UTF-16 units', () => {
    expect(characterCount('🐉'.repeat(6))).toBe(6);
    expect(metRequirements('🐉'.repeat(6))[0]).toBe(false);
    expect(metRequirements('🐉'.repeat(12))[0]).toBe(true);
  });
});
