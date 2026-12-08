import { describe, expect, it } from 'vitest';
import { characterCount, checkLength, checkRequired } from '../viewModels/fieldChecks';

const LIMITS = { min: 3, max: 5 };

describe('field checks', () => {
  it('refuses an empty required field and accepts any other value', () => {
    expect(checkRequired('email', '')).toBe('Ce champ est obligatoire.');
    expect(checkRequired('email', ' ')).toBeNull();
  });

  it.each([
    ['', 'Ce champ est obligatoire.'],
    ['ab', 'Au moins 3 caractères.'],
    ['abcdef', 'Au plus 5 caractères.'],
  ])('refuses %j with the message of the contract code', (value, message) => {
    expect(checkLength('username', value, LIMITS)).toBe(message);
  });

  it.each(['abc', 'abcde'])('accepts %j, at the limits', (value) => {
    expect(checkLength('username', value, LIMITS)).toBeNull();
  });

  it('counts characters as the contract does, an emoji counting for one', () => {
    expect(characterCount('🐉🐉🐉')).toBe(3);
    expect(checkLength('username', '🐉🐉🐉', LIMITS)).toBeNull();
  });
});
