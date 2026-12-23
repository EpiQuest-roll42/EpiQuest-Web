import { randomInt } from 'node:crypto';

const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const HALF_LENGTH = 5;

function randomHalf(): string {
  let half = '';
  for (let index = 0; index < HALF_LENGTH; index += 1) {
    half += CROCKFORD_ALPHABET[randomInt(CROCKFORD_ALPHABET.length)];
  }
  return half;
}

export function generateInvitationCode(): string {
  return `${randomHalf()}-${randomHalf()}`;
}

export function normalizeInvitationCode(code: string): string {
  return code.toUpperCase();
}

export function invitationUrl(webUrl: string, code: string): string {
  return `${webUrl}/rejoindre#${code}`;
}
