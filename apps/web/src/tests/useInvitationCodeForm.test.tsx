import { act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  INVITATION_CODE_REQUIRED_MESSAGE,
  invitationCodeFrom,
  useInvitationCodeForm,
} from '../viewModels/useInvitationCodeForm';
import { renderViewModel } from './renderViewModel';

function renderInvitationCodeForm() {
  return renderViewModel(() => useInvitationCodeForm(), { path: '/campagnes' });
}

describe('invitationCodeFrom', () => {
  it('keeps a typed code without the surrounding spaces', () => {
    expect(invitationCodeFrom('  7KQ2M-9XMAT ')).toBe('7KQ2M-9XMAT');
  });

  it('reads the code of a pasted invitation link', () => {
    expect(invitationCodeFrom('http://localhost:5173/rejoindre#7KQ2M-9XMAT')).toBe('7KQ2M-9XMAT');
  });

  it('gives an empty code for blank text or a link without a code', () => {
    expect(invitationCodeFrom('   ')).toBe('');
    expect(invitationCodeFrom('http://localhost:5173/rejoindre#')).toBe('');
  });
});

describe('useInvitationCodeForm', () => {
  it('starts empty, without error or focus request', () => {
    const { result } = renderInvitationCodeForm();

    expect(result.current.invitationCode).toBe('');
    expect(result.current.invitationCodeError).toBeNull();
    expect(result.current.focusRequest).toBeNull();
  });

  it('refuses an empty code, stays on the page and asks to focus the field', () => {
    const { result, currentPath } = renderInvitationCodeForm();

    act(() => result.current.submit());

    expect(result.current.invitationCodeError).toBe(INVITATION_CODE_REQUIRED_MESSAGE);
    expect(result.current.focusRequest).toEqual({ target: 'invitationCode' });
    expect(currentPath()).toBe('/campagnes');
  });

  it('asks for the focus again on each failed submit, but not while typing', () => {
    const { result } = renderInvitationCodeForm();

    act(() => result.current.submit());
    const firstRequest = result.current.focusRequest;
    act(() => result.current.setInvitationCode(' '));
    expect(result.current.focusRequest).toBe(firstRequest);

    act(() => result.current.submit());
    expect(result.current.focusRequest).not.toBe(firstRequest);
  });

  it('opens /rejoindre with the code in the fragment, which is never sent to the server', () => {
    const { result, currentPath } = renderInvitationCodeForm();

    act(() => result.current.setInvitationCode(' 7KQ2M-9XMAT '));
    act(() => result.current.submit());

    expect(currentPath()).toBe('/rejoindre#7KQ2M-9XMAT');
  });

  it('clears the error once a code is sent', () => {
    const { result } = renderInvitationCodeForm();

    act(() => result.current.submit());
    act(() => result.current.setInvitationCode('7KQ2M-9XMAT'));
    act(() => result.current.submit());

    expect(result.current.invitationCodeError).toBeNull();
  });
});
