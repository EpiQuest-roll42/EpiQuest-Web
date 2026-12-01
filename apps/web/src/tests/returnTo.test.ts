import { describe, expect, it } from 'vitest';
import { getSafeReturnTo } from '../viewModels/returnTo';

describe('getSafeReturnTo', () => {
  it('goes to the campaign list when no page was requested', () => {
    expect(getSafeReturnTo(null)).toBe('/campagnes');
    expect(getSafeReturnTo(undefined)).toBe('/campagnes');
    expect(getSafeReturnTo({})).toBe('/campagnes');
    expect(getSafeReturnTo({ returnTo: 42 })).toBe('/campagnes');
  });

  it('returns to the requested page of the application, with its query and fragment', () => {
    expect(getSafeReturnTo({ returnTo: '/rejoindre#7KQ2M-9XMAT' })).toBe('/rejoindre#7KQ2M-9XMAT');
    expect(getSafeReturnTo({ returnTo: '/campagnes?role=gm' })).toBe('/campagnes?role=gm');
  });

  it.each([
    'https://faux-site.example/connexion',
    '//faux-site.example/connexion',
    'javascript:alert(1)',
  ])('never sends the user to another site (%s)', (returnTo) => {
    expect(getSafeReturnTo({ returnTo })).toBe('/campagnes');
  });
});
