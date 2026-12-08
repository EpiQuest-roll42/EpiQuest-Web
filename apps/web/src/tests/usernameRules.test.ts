import { describe, expect, it } from 'vitest';
import { checkUsername, USERNAME_FORMAT_MESSAGE } from '../viewModels/usernameRules';

describe('checkUsername', () => {
  it.each(['Kil', 'Killian_42', 'A'.repeat(20)])('accepts %s', (username) => {
    expect(checkUsername(username)).toBeNull();
  });

  it.each([
    ['', 'Ce champ est obligatoire.'],
    ['Ki', 'Au moins 3 caractères.'],
    ['A'.repeat(21), 'Au plus 20 caractères.'],
    ['Kilián', USERNAME_FORMAT_MESSAGE],
    ['Kil lian', USERNAME_FORMAT_MESSAGE],
    ['Kil-lian', USERNAME_FORMAT_MESSAGE],
  ])('refuses %j with a message', (username, message) => {
    expect(checkUsername(username)).toBe(message);
  });
});
