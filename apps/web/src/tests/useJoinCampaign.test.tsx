import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useEffect, type PropsWithChildren } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { RepositoriesProvider } from '../app/RepositoriesProvider';
import type { CampaignPlayerView, InvitationPreview, Problem } from '../models/api/schema';
import { ApiError } from '../models/repositories/ApiError';
import type { CampaignRepository } from '../models/repositories/CampaignRepository';
import { createMockAuthRepository } from '../models/repositories/mockAuthRepository';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import { createMockDisplaySessionRepository } from '../models/repositories/mockDisplaySessionRepository';
import { createMockPlayerRollRepository } from '../models/repositories/mockPlayerRollRepository';
import { createMockPlayerSceneRepository } from '../models/repositories/mockPlayerSceneRepository';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
import { TOO_MANY_ATTEMPTS_MESSAGE } from '../viewModels/formErrors';
import {
  ALREADY_MEMBER_MESSAGE,
  CODE_STEP_MESSAGE,
  INVITATION_CODE_FORMAT_MESSAGE,
  INVITATION_CODE_REQUIRED_MESSAGE,
  INVITATION_NOT_FOUND_MESSAGE,
  isInvitationCode,
  JOIN_FAILED_MESSAGE,
  LOOKUP_FAILED_MESSAGE,
  normalizeInvitationCode,
  PREVIEW_STEP_MESSAGE,
  useJoinCampaign,
  type JoinCampaignScreenState,
} from '../viewModels/useJoinCampaign';

const preview: InvitationPreview = {
  campaignName: 'Le Bastion des Marées',
  gm: { id: '00000000-0000-4000-8300-000000000001', username: 'CapitaineAzur' },
  playerCount: 3,
};

const joinedCampaign: CampaignPlayerView = {
  viewerRole: 'player',
  id: '00000000-0000-4000-8400-000000000001',
  name: preview.campaignName,
  gm: preview.gm,
  playerCount: 4,
  myCharacter: null,
  createdAt: '2026-11-05T19:00:00Z',
};

function apiError(status: number, errors?: Problem['errors']): ApiError {
  return new ApiError({
    type: '/problems/test',
    title: 'Test',
    status,
    ...(errors ? { errors } : {}),
  });
}

function renderJoinCampaign({
  initialEntry = '/rejoindre',
  lookupInvitation = vi.fn<CampaignRepository['lookupInvitation']>(async () => preview),
  join = vi.fn<CampaignRepository['join']>(async () => joinedCampaign),
}: {
  initialEntry?: string;
  lookupInvitation?: CampaignRepository['lookupInvitation'];
  join?: CampaignRepository['join'];
} = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const repositories = {
    auth: createMockAuthRepository(),
    campaigns: { ...createMockCampaignRepository(), lookupInvitation, join },
    displaySessions: createMockDisplaySessionRepository(),
    playerRolls: createMockPlayerRollRepository(),
    playerScenes: createMockPlayerSceneRepository(),
    users: createMockUserRepository(),
    session: createMockSessionRepository(),
  };
  const visited: string[] = [];

  function LocationProbe() {
    const location = useLocation();
    useEffect(() => {
      visited.push(`${location.pathname}${location.hash}`);
    }, [location]);
    return null;
  }

  function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>
        <RepositoriesProvider repositories={repositories}>
          <MemoryRouter initialEntries={[initialEntry]}>
            <LocationProbe />
            <Routes>
              <Route path="/rejoindre" element={children} />
              <Route path="*" element={null} />
            </Routes>
          </MemoryRouter>
        </RepositoriesProvider>
      </QueryClientProvider>
    );
  }

  const rendered = renderHook(() => useJoinCampaign(), { wrapper: Wrapper });
  return { ...rendered, invalidate, currentPath: () => visited.at(-1) };
}

function typeCode(result: { current: JoinCampaignScreenState }, code: string) {
  act(() => result.current.setInvitationCode(code));
}

async function checkCode(result: { current: JoinCampaignScreenState }, code: string) {
  typeCode(result, code);
  act(() => result.current.check());
  await waitFor(() => expect(result.current.isChecking).toBe(false));
}

describe('normalizeInvitationCode', () => {
  it('puts the code in capitals, removes the spaces and adds the missing dash', () => {
    expect(normalizeInvitationCode('7kq2m-9xmat')).toBe('7KQ2M-9XMAT');
    expect(normalizeInvitationCode(' 7kq2m 9xmat ')).toBe('7KQ2M-9XMAT');
    expect(normalizeInvitationCode('7KQ2M9XMAT')).toBe('7KQ2M-9XMAT');
    expect(normalizeInvitationCode('7KQ2M - 9XMAT')).toBe('7KQ2M-9XMAT');
  });

  it('reads the code of a pasted invitation link', () => {
    expect(normalizeInvitationCode('http://localhost:5173/rejoindre#7kq2m-9xmat')).toBe(
      '7KQ2M-9XMAT',
    );
  });

  it('adds no dash to a text that does not have the length of a code', () => {
    expect(normalizeInvitationCode('abc')).toBe('ABC');
    expect(normalizeInvitationCode('7KQ2M9XMA')).toBe('7KQ2M9XMA');
  });
});

describe('isInvitationCode', () => {
  it('accepts the contract format and refuses I, L, O, U, a missing dash or a wrong length', () => {
    expect(isInvitationCode('7KQ2M-9XMAT')).toBe(true);
    expect(isInvitationCode('7KQ2M9XMAT')).toBe(false);
    expect(isInvitationCode('7KQ2M-9XMA')).toBe(false);
    expect(isInvitationCode('ABCDI-23456')).toBe(false);
    expect(isInvitationCode('ABCDL-23456')).toBe(false);
    expect(isInvitationCode('ABCDO-23456')).toBe(false);
    expect(isInvitationCode('ABCDU-23456')).toBe(false);
  });
});

describe('useJoinCampaign', () => {
  it('prefills the field with the code read from the address, normalized', () => {
    const { result } = renderJoinCampaign({ initialEntry: '/rejoindre#7kq2m9xmat' });

    expect(result.current).toMatchObject({
      invitationCode: '7KQ2M-9XMAT',
      invitationCodeError: null,
      formError: null,
      preview: null,
      statusMessage: '',
    });
  });

  it('starts with an empty field when the address has no code', () => {
    const { result } = renderJoinCampaign();

    expect(result.current.invitationCode).toBe('');
  });

  it('asks for a code and sends nothing when the field is empty', () => {
    const lookupInvitation = vi.fn<CampaignRepository['lookupInvitation']>();
    const { result } = renderJoinCampaign({ lookupInvitation });

    act(() => result.current.check());

    expect(result.current.invitationCodeError).toBe(INVITATION_CODE_REQUIRED_MESSAGE);
    expect(result.current.focusRequest).toEqual({ target: 'invitationCode' });
    expect(lookupInvitation).not.toHaveBeenCalled();
  });

  it('checks the format of the contract before sending anything', () => {
    const lookupInvitation = vi.fn<CampaignRepository['lookupInvitation']>();
    const { result } = renderJoinCampaign({ lookupInvitation });

    typeCode(result, 'abcdi-23456');
    act(() => result.current.check());

    expect(result.current.invitationCode).toBe('ABCDI-23456');
    expect(result.current.invitationCodeError).toBe(INVITATION_CODE_FORMAT_MESSAGE);
    expect(lookupInvitation).not.toHaveBeenCalled();
  });

  it('sends the normalized code and shows it in the field', async () => {
    const lookupInvitation = vi.fn<CampaignRepository['lookupInvitation']>(async () => preview);
    const { result } = renderJoinCampaign({ lookupInvitation });

    await checkCode(result, '7kq2m 9xmat');

    expect(lookupInvitation).toHaveBeenCalledWith('7KQ2M-9XMAT');
    expect(result.current.invitationCode).toBe('7KQ2M-9XMAT');
  });

  it('shows the preview and announces the new step once the code is found', async () => {
    const { result } = renderJoinCampaign({ initialEntry: '/rejoindre#7KQ2M-9XMAT' });

    act(() => result.current.check());
    await waitFor(() => expect(result.current.preview).toEqual(preview));

    expect(result.current.statusMessage).toBe(PREVIEW_STEP_MESSAGE);
    expect(result.current.focusRequest).toBeNull();
  });

  it('reports the check in progress and ignores a second check meanwhile', async () => {
    const lookupInvitation = vi.fn<CampaignRepository['lookupInvitation']>(
      () => new Promise(() => {}),
    );
    const { result } = renderJoinCampaign({ lookupInvitation });
    typeCode(result, '7KQ2M-9XMAT');

    act(() => result.current.check());
    await waitFor(() => expect(result.current.isChecking).toBe(true));
    act(() => result.current.check());

    expect(lookupInvitation).toHaveBeenCalledTimes(1);
  });

  it('puts the message of an unknown or expired code under the field (404)', async () => {
    const { result } = renderJoinCampaign({
      lookupInvitation: vi.fn(async () => {
        throw apiError(404);
      }),
    });

    await checkCode(result, '7KQ2M-9XMAT');

    expect(result.current.invitationCodeError).toBe(INVITATION_NOT_FOUND_MESSAGE);
    expect(result.current.formError).toBeNull();
    expect(result.current.preview).toBeNull();
    expect(result.current.focusRequest).toEqual({ target: 'invitationCode' });
  });

  it('puts the format message under the field when the API refuses the code (400)', async () => {
    const { result } = renderJoinCampaign({
      lookupInvitation: vi.fn(async () => {
        throw apiError(400, [{ field: 'code', code: 'invalid_format' }]);
      }),
    });

    await checkCode(result, '7KQ2M-9XMAT');

    expect(result.current.invitationCodeError).toBe(INVITATION_CODE_FORMAT_MESSAGE);
    expect(result.current.formError).toBeNull();
  });

  it.each([
    [429, TOO_MANY_ATTEMPTS_MESSAGE],
    [500, LOOKUP_FAILED_MESSAGE],
  ])('shows a message for the whole form after a %i', async (status, message) => {
    const { result } = renderJoinCampaign({
      lookupInvitation: vi.fn(async () => {
        throw apiError(status);
      }),
    });

    await checkCode(result, '7KQ2M-9XMAT');

    expect(result.current.formError).toBe(message);
    expect(result.current.invitationCodeError).toBeNull();
    expect(result.current.focusRequest).toEqual({ target: 'form' });
  });

  it('asks for the focus again after each failure, even an identical one', async () => {
    const { result } = renderJoinCampaign({
      lookupInvitation: vi.fn(async () => {
        throw apiError(404);
      }),
    });

    await checkCode(result, '7KQ2M-9XMAT');
    const firstRequest = result.current.focusRequest;
    typeCode(result, '7KQ2M-9XMAV');
    expect(result.current.focusRequest).toBe(firstRequest);
    await checkCode(result, '7KQ2M-9XMAV');

    expect(result.current.focusRequest).toEqual({ target: 'invitationCode' });
    expect(result.current.focusRequest).not.toBe(firstRequest);
  });

  it('joins with the checked code, refreshes the campaign list and opens the campaign', async () => {
    const join = vi.fn<CampaignRepository['join']>(async () => joinedCampaign);
    const { result, invalidate, currentPath } = renderJoinCampaign({ join });
    await checkCode(result, '7kq2m9xmat');

    act(() => result.current.join());

    await waitFor(() => expect(currentPath()).toBe(`/campagnes/${joinedCampaign.id}`));
    expect(join).toHaveBeenCalledWith({ code: '7KQ2M-9XMAT' });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['campaigns'] });
  });

  it.each([
    [409, ALREADY_MEMBER_MESSAGE],
    [404, INVITATION_NOT_FOUND_MESSAGE],
    [429, TOO_MANY_ATTEMPTS_MESSAGE],
    [500, JOIN_FAILED_MESSAGE],
  ])('keeps the preview and shows a message after a %i when joining', async (status, message) => {
    const { result, currentPath } = renderJoinCampaign({
      join: vi.fn(async () => {
        throw apiError(
          status,
          status === 409 ? [{ field: 'code', code: 'already_member' }] : undefined,
        );
      }),
    });
    await checkCode(result, '7KQ2M-9XMAT');

    act(() => result.current.join());
    await waitFor(() => expect(result.current.isJoining).toBe(false));

    expect(result.current.formError).toBe(message);
    expect(result.current.preview).toEqual(preview);
    expect(result.current.focusRequest).toEqual({ target: 'form' });
    expect(currentPath()).toBe('/rejoindre');
  });

  it('goes back to the code, kept in the field, and announces it on cancel', async () => {
    const { result } = renderJoinCampaign();
    await checkCode(result, '7KQ2M-9XMAT');

    act(() => result.current.cancel());

    expect(result.current).toMatchObject({
      preview: null,
      invitationCode: '7KQ2M-9XMAT',
      formError: null,
      statusMessage: CODE_STEP_MESSAGE,
    });
  });

  it('cannot be cancelled while joining', async () => {
    const join = vi.fn<CampaignRepository['join']>(() => new Promise(() => {}));
    const { result } = renderJoinCampaign({ join });
    await checkCode(result, '7KQ2M-9XMAT');

    act(() => result.current.join());
    await waitFor(() => expect(result.current.isJoining).toBe(true));
    act(() => result.current.cancel());

    expect(result.current.preview).toEqual(preview);
  });
});
