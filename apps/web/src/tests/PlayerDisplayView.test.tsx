import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ScenePartyView } from '../models/api/schema';
import type { PlayerSceneRepository } from '../models/repositories/PlayerSceneRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { renderRoute } from './renderRoute';

const campaignId = MOCK_DEMO_IDS.gameMasterCampaign;
const PAGE_LOAD_TIMEOUT_MS = 5_000;

const demoScene: ScenePartyView = {
  view: 'party',
  activeMap: null,
  round: 2,
  initiative: [
    {
      kind: 'character',
      tokenId: MOCK_DEMO_IDS.characterToken,
      characterId: MOCK_DEMO_IDS.character,
      name: 'Mira',
      hitPoints: { current: 8, max: 10, temporary: 0 },
    },
    {
      kind: 'creature',
      tokenId: MOCK_DEMO_IDS.creatureToken,
      displayName: 'Brute des brumes',
      healthState: 'wounded',
    },
  ],
  currentTurn: MOCK_DEMO_IDS.characterToken,
  document: null,
};

function sceneRepository(getScene: PlayerSceneRepository['getScene']) {
  return { getScene };
}

describe('PlayerDisplayView', () => {
  it('shows the party initiative in order and marks the active turn', async () => {
    const getScene = vi.fn<PlayerSceneRepository['getScene']>().mockResolvedValue(demoScene);
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerScenes: sceneRepository(getScene),
    });

    expect(
      await screen.findByRole(
        'heading',
        { name: 'Ordre des tours' },
        { timeout: PAGE_LOAD_TIMEOUT_MS },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Round 2')).toBeInTheDocument();
    expect(screen.getByText('Au tour de Mira')).toBeInTheDocument();

    const initiative = screen.getByRole('list', { name: 'Ordre des tours' });
    expect([...initiative.querySelectorAll('li')].map((item) => item.textContent)).toEqual([
      'Mira',
      'Brute des brumes',
    ]);
    expect(screen.getByText('Mira').closest('li')).toHaveAttribute('aria-current', 'step');
    expect(screen.queryByText('display-token')).not.toBeInTheDocument();
    expect(getScene).toHaveBeenCalledWith(campaignId, 'display-token');
    await waitFor(() => expect(router.state.location.hash).toBe(''));
    router.dispose();
  });

  it('shows the game master turn when the active creature is hidden from the party', async () => {
    const scene: ScenePartyView = {
      ...demoScene,
      initiative: demoScene.initiative.slice(0, 1),
      currentTurn: null,
    };
    const getScene = vi.fn<PlayerSceneRepository['getScene']>().mockResolvedValue(scene);
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerScenes: sceneRepository(getScene),
    });

    expect(await screen.findByText('Tour du MJ')).toBeInTheDocument();
    expect(screen.queryByText('Brute des brumes')).not.toBeInTheDocument();
    router.dispose();
  });

  it('reports when there is no active combat', async () => {
    const scene: ScenePartyView = {
      ...demoScene,
      round: null,
      initiative: [],
      currentTurn: null,
    };
    const getScene = vi.fn<PlayerSceneRepository['getScene']>().mockResolvedValue(scene);
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerScenes: sceneRepository(getScene),
    });

    expect(await screen.findByText('Aucun combat en cours.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    router.dispose();
  });

  it('reports a safe loading error and lets the user retry', async () => {
    const user = userEvent.setup();
    const getScene = vi
      .fn<PlayerSceneRepository['getScene']>()
      .mockRejectedValueOnce(new Error('private response detail'))
      .mockResolvedValueOnce(demoScene);
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerScenes: sceneRepository(getScene),
    });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Impossible de charger l’ordre des tours. Veuillez réessayer.');
    expect(alert).not.toHaveTextContent('private response detail');

    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Au tour de Mira')).toBeInTheDocument();
    expect(getScene).toHaveBeenCalledTimes(2);
    router.dispose();
  });

  it('does not request a scene when the display token is missing', async () => {
    const getScene = vi.fn<PlayerSceneRepository['getScene']>();
    const { router } = renderRoute(`/vue-joueurs/${campaignId}`, {
      playerScenes: sceneRepository(getScene),
    });

    expect(
      await screen.findByText(/Ouvrez la vue depuis l’écran du maître du jeu/),
    ).toBeInTheDocument();
    expect(getScene).not.toHaveBeenCalled();
    router.dispose();
  });
});
