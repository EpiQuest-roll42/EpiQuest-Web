import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DisplaySessionRepository } from '../models/repositories/DisplaySessionRepository';
import { createMockDisplaySessionRepository } from '../models/repositories/mockDisplaySessionRepository';
import { renderRoute } from './renderRoute';

const campaignId = '00000000-0000-4000-8000-000000000011';
const PAGE_LOAD_TIMEOUT_MS = 5_000;

function createPopup() {
  return {
    opener: window,
    closed: false,
    location: { replace: vi.fn() },
    close: vi.fn(),
  } as unknown as WindowProxy;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GameMasterView', () => {
  it('opens a blank window before requesting a display session, then navigates with its token', async () => {
    const user = userEvent.setup();
    const popup = createPopup();
    let resolveSession:
      ((session: Awaited<ReturnType<DisplaySessionRepository['create']>>) => void) | undefined;
    const create = vi.fn<DisplaySessionRepository['create']>(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve;
        }),
    );
    const windowOpen = vi.spyOn(window, 'open').mockReturnValue(popup);
    const { router } = renderRoute(`/campagnes/${campaignId}`, {
      displaySessions: { ...createMockDisplaySessionRepository(), create },
    });

    const openButton = await screen.findByRole(
      'button',
      { name: "Ouvrir l'écran de table" },
      { timeout: PAGE_LOAD_TIMEOUT_MS },
    );
    await user.click(openButton);

    expect(windowOpen).toHaveBeenCalledWith('about:blank', '_blank');
    expect(popup.opener).toBeNull();
    expect(create).toHaveBeenCalledWith(campaignId);
    expect(windowOpen.mock.invocationCallOrder[0]).toBeLessThan(
      create.mock.invocationCallOrder[0] ?? Number.POSITIVE_INFINITY,
    );

    resolveSession?.({
      id: '00000000-0000-4000-8000-000000000051',
      token: 'display-token',
      expiresAt: '2027-01-01T00:00:00Z',
    });
    await waitFor(() =>
      expect(popup.location.replace).toHaveBeenCalledWith(
        `${window.location.origin}/vue-joueurs/${campaignId}#display-token`,
      ),
    );
    expect(popup.close).not.toHaveBeenCalled();
    router.dispose();
  });

  it('explains when the browser blocks the player-display window', async () => {
    const user = userEvent.setup();
    const create = vi.fn<DisplaySessionRepository['create']>();
    vi.spyOn(window, 'open').mockReturnValue(null);
    const { router } = renderRoute(`/campagnes/${campaignId}`, {
      displaySessions: { ...createMockDisplaySessionRepository(), create },
    });

    const openButton = await screen.findByRole(
      'button',
      { name: "Ouvrir l'écran de table" },
      { timeout: PAGE_LOAD_TIMEOUT_MS },
    );
    await user.click(openButton);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Autorisez les fenêtres pop-up pour ouvrir l'écran de table.",
    );
    expect(create).not.toHaveBeenCalled();
    router.dispose();
  });

  it('closes the blank window and reports a safe error when session creation fails', async () => {
    const user = userEvent.setup();
    const popup = createPopup();
    const create = vi
      .fn<DisplaySessionRepository['create']>()
      .mockRejectedValue(new Error('secret'));
    vi.spyOn(window, 'open').mockReturnValue(popup);
    const { router } = renderRoute(`/campagnes/${campaignId}`, {
      displaySessions: { ...createMockDisplaySessionRepository(), create },
    });

    const openButton = await screen.findByRole(
      'button',
      { name: "Ouvrir l'écran de table" },
      { timeout: PAGE_LOAD_TIMEOUT_MS },
    );
    await user.click(openButton);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Impossible d'ouvrir l'écran de table. Veuillez réessayer.",
    );
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(popup.close).toHaveBeenCalledOnce();
    router.dispose();
  });
});
