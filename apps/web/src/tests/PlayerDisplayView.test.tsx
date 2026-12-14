import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { MapPartyView, ScenePartyView } from '../models/api/schema';
import type { PlayerRollRepository } from '../models/repositories/PlayerRollRepository';
import type { PlayerSceneRepository } from '../models/repositories/PlayerSceneRepository';
import { mockApiError } from '../models/repositories/mockApi';
import { createMockRollResult } from '../models/repositories/mockDice';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { createMockPlayerSceneRepository } from '../models/repositories/mockPlayerSceneRepository';
import { DISPLAY_LINK_INVALID_MESSAGE } from '../viewModels/usePlayerDisplayQuery';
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

function rollRepository(
  listLatestPublicRolls: PlayerRollRepository['listLatestPublicRolls'],
): PlayerRollRepository {
  return { listLatestPublicRolls };
}

async function demoMapScene(): Promise<ScenePartyView & { activeMap: MapPartyView }> {
  const scene = await createMockPlayerSceneRepository().getScene(campaignId, 'display-token');
  const map = scene.activeMap;
  if (map === null) {
    throw new Error('The demo player scene should contain a map.');
  }
  return { ...scene, activeMap: map };
}

describe('PlayerDisplayView', () => {
  it('shows the table of the game master, without its hidden creatures and rolls', async () => {
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`);

    const initiative = await screen.findByRole(
      'list',
      { name: 'Initiative' },
      { timeout: PAGE_LOAD_TIMEOUT_MS },
    );
    expect(initiative).toHaveTextContent('Gorak');
    expect(initiative).not.toHaveTextContent('Rat des cendres');
    expect(screen.getByText('Round 3 · Au tour de Gorak')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Lettre du contremaître' }),
    ).toBeInTheDocument();

    const rolls = await screen.findByRole('list', { name: 'Derniers jets publics' });
    expect(rolls.querySelectorAll(':scope > li')).toHaveLength(2);
    expect(rolls).toHaveTextContent('Arwen · Lysandre : 1d20+7 = 16');
    expect(rolls).not.toHaveTextContent('1d20+1');
    expect(rolls).not.toHaveTextContent('1d20+5');
    router.dispose();
  });

  it('does not render a non-public roll returned by a repository', async () => {
    const publicRoll = createMockRollResult('1d20', {
      visibility: 'public',
    });
    const privateRoll = createMockRollResult('2d20', {
      visibility: 'private',
    });
    const listLatestPublicRolls = vi
      .fn<PlayerRollRepository['listLatestPublicRolls']>()
      .mockResolvedValue([privateRoll, publicRoll]);
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerRolls: rollRepository(listLatestPublicRolls),
    });

    expect(await screen.findByText(/1d20/)).toBeInTheDocument();
    expect(screen.queryByText(/2d20/)).not.toBeInTheDocument();
    router.dispose();
  });

  it('reports an empty public roll list', async () => {
    const listLatestPublicRolls = vi
      .fn<PlayerRollRepository['listLatestPublicRolls']>()
      .mockResolvedValue([]);
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerRolls: rollRepository(listLatestPublicRolls),
    });

    expect(await screen.findByText('Aucun jet public récent.')).toBeInTheDocument();
    expect(listLatestPublicRolls).toHaveBeenCalledWith(campaignId, 'display-token');
    router.dispose();
  });

  it('shows a safe roll loading error and lets the user retry', async () => {
    const user = userEvent.setup();
    const listLatestPublicRolls = vi
      .fn<PlayerRollRepository['listLatestPublicRolls']>()
      .mockRejectedValueOnce(new Error('private response detail'))
      .mockResolvedValueOnce([]);
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerRolls: rollRepository(listLatestPublicRolls),
    });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Impossible de charger les jets publics. Veuillez réessayer.');
    expect(alert).not.toHaveTextContent('private response detail');

    await user.click(screen.getByRole('button', { name: 'Réessayer les jets' }));
    expect(await screen.findByText('Aucun jet public récent.')).toBeInTheDocument();
    expect(listLatestPublicRolls).toHaveBeenCalledTimes(2);
    router.dispose();
  });

  it('shows the party initiative in order with the approximate state of each creature', async () => {
    const getScene = vi.fn<PlayerSceneRepository['getScene']>().mockResolvedValue(demoScene);
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerScenes: sceneRepository(getScene),
    });

    expect(
      await screen.findByRole('heading', { name: 'Initiative' }, { timeout: PAGE_LOAD_TIMEOUT_MS }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Écran de table' })).toBeInTheDocument();
    expect(screen.getByText('Round 2 · Au tour de Mira')).toBeInTheDocument();

    const initiative = screen.getByRole('list', { name: 'Initiative' });
    const [mira, brute] = within(initiative).getAllByRole('listitem');
    expect(mira).toHaveTextContent('Mira');
    expect(mira).toHaveTextContent('8 PV sur 10');
    expect(mira).toHaveTextContent('Son tour');
    expect(mira).toHaveAttribute('aria-current', 'step');
    expect(brute).toHaveTextContent('Brute des brumes');
    expect(brute).toHaveTextContent('Blessé');
    expect(brute).not.toHaveTextContent('PV');
    expect(brute).not.toHaveAttribute('aria-current');
    expect(screen.queryByText('display-token')).not.toBeInTheDocument();
    expect(getScene).toHaveBeenCalledWith(campaignId, 'display-token');
    await waitFor(() => expect(router.state.location.hash).toBe(''));
    router.dispose();
  });

  it('shows a fallen character as down and the visible effects of each combatant', async () => {
    const scene = await demoMapScene();
    const getScene = vi.fn<PlayerSceneRepository['getScene']>().mockResolvedValue({
      ...scene,
      initiative: [
        {
          kind: 'character',
          tokenId: MOCK_DEMO_IDS.characterToken,
          characterId: MOCK_DEMO_IDS.character,
          name: 'Mira',
          hitPoints: { current: 0, max: 10, temporary: 0 },
        },
        {
          kind: 'creature',
          tokenId: MOCK_DEMO_IDS.creatureToken,
          displayName: 'Brute des brumes',
          healthState: 'unharmed',
        },
      ],
      activeMap: {
        ...scene.activeMap,
        tokens: scene.activeMap.tokens.map((token) =>
          token.kind === 'creature'
            ? { ...token, conditions: [{ name: 'Empoisonné', condition: null }] }
            : token,
        ),
      },
    });
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerScenes: sceneRepository(getScene),
    });

    const initiative = await screen.findByRole(
      'list',
      { name: 'Initiative' },
      { timeout: PAGE_LOAD_TIMEOUT_MS },
    );
    const [mira, brute] = within(initiative).getAllByRole('listitem');
    expect(mira).toHaveTextContent('0 PV sur 10');
    expect(mira).toHaveTextContent('À terre');
    expect(brute).toHaveTextContent('Indemne');
    expect(
      within(initiative).getByRole('list', { name: 'Effets sur Brute des brumes' }),
    ).toHaveTextContent('Empoisonné');
    router.dispose();
  });

  it('shows a shown document in place of the map', async () => {
    const scene = await demoMapScene();
    const getScene = vi.fn<PlayerSceneRepository['getScene']>().mockResolvedValue({
      ...scene,
      document: {
        view: 'party',
        id: '00000000-0000-4000-8000-000000000077',
        title: 'Avis de recherche',
        kind: 'text',
        body: 'Récompense : 50 pièces d’or.',
        image: null,
        revealedAt: '2026-12-02T19:15:00Z',
      },
    });
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerScenes: sceneRepository(getScene),
    });

    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: 'Avis de recherche' },
        { timeout: PAGE_LOAD_TIMEOUT_MS },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Récompense : 50 pièces d’or.')).toBeInTheDocument();
    expect(screen.getByText('Document révélé')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Le vieux phare/ })).not.toBeInTheDocument();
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

    expect(await screen.findByText('Round 2 · Tour du MJ')).toBeInTheDocument();
    expect(screen.queryByText('Brute des brumes')).not.toBeInTheDocument();
    router.dispose();
  });

  it('renders only party map details allowed by the visible and explored cells', async () => {
    const scene = await demoMapScene();
    const map = scene.activeMap;

    const mapWithOutOfSightTokens: MapPartyView = {
      ...map,
      tokens: [
        ...map.tokens,
        {
          kind: 'character',
          id: '00000000-0000-4000-8000-000000000039',
          cell: { col: 4, row: 3 },
          characterId: '00000000-0000-4000-8000-000000000039',
          name: 'Allié exploré',
          hitPoints: { current: 4, max: 6, temporary: 0 },
          conditions: [],
        },
        {
          kind: 'creature',
          id: '00000000-0000-4000-8000-000000000040',
          cell: { col: 4, row: 3 },
          displayName: 'Créature hors de vue',
          healthState: 'unharmed',
          conditions: [],
        },
        {
          kind: 'creature',
          id: '00000000-0000-4000-8000-000000000041',
          cell: { col: 7, row: 7 },
          displayName: 'Créature cachée',
          healthState: 'unharmed',
          conditions: [],
        },
      ],
    };
    const getScene = vi
      .fn<PlayerSceneRepository['getScene']>()
      .mockResolvedValue({ ...scene, activeMap: mapWithOutOfSightTokens });
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerScenes: sceneRepository(getScene),
    });

    const board = await screen.findByRole('img', { name: /Le vieux phare/ });
    expect(board).toHaveAttribute(
      'aria-label',
      'Le vieux phare : grille de 8 colonnes sur 8 lignes, 4 cases visibles, 2 explorées et 58 masquées.',
    );
    expect(screen.getByRole('heading', { name: 'Carte' })).toBeInTheDocument();
    expect(screen.getByText('Le vieux phare', { selector: 'p' })).toBeInTheDocument();

    const mapTokens = screen.getByRole('list', { name: 'Pions sur la carte' });
    expect(mapTokens).toHaveTextContent('Mira, allié, 8 PV sur 10, case C4');
    expect(mapTokens).toHaveTextContent('Brute des brumes, ennemi, blessé, case D4');
    expect(mapTokens).toHaveTextContent('Allié exploré, allié, 4 PV sur 6, case E4');
    expect(mapTokens).not.toHaveTextContent('Créature hors de vue');
    expect(mapTokens).not.toHaveTextContent('Créature cachée');

    expect(
      screen.getByRole('list', { name: 'Pions sur la carte' }).parentElement,
    ).toHaveTextContent('Mur entre les sommets');
    const zoom = screen.getByRole('group', { name: 'Zoom de la carte' });
    expect(within(zoom).getByRole('button', { name: 'Zoomer' })).toBeEnabled();
    expect(within(zoom).getByRole('button', { name: 'Dézoomer' })).toBeDisabled();
    router.dispose();
  });

  it('shows a safe retry error when the party map fog is malformed', async () => {
    const scene = await demoMapScene();
    const map = scene.activeMap;

    const getScene = vi.fn<PlayerSceneRepository['getScene']>().mockResolvedValue({
      ...scene,
      activeMap: {
        ...map,
        fog: {
          ...map.fog,
          visible: { encoding: 'bitset', data: 'AA==' },
        },
      },
    });
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerScenes: sceneRepository(getScene),
    });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Impossible de charger l'écran de table. Veuillez réessayer.");
    expect(alert).not.toHaveTextContent('brouillard invalide');
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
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
    expect(screen.queryByRole('list', { name: 'Initiative' })).not.toBeInTheDocument();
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
    expect(alert).toHaveTextContent("Impossible de charger l'écran de table. Veuillez réessayer.");
    expect(alert).not.toHaveTextContent('private response detail');

    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Round 2 · Au tour de Mira')).toBeInTheDocument();
    expect(getScene).toHaveBeenCalledTimes(2);
    router.dispose();
  });

  it('does not request a scene when the display token is missing', async () => {
    const getScene = vi.fn<PlayerSceneRepository['getScene']>();
    const listLatestPublicRolls = vi.fn<PlayerRollRepository['listLatestPublicRolls']>();
    const { router } = renderRoute(`/vue-joueurs/${campaignId}`, {
      playerScenes: sceneRepository(getScene),
      playerRolls: rollRepository(listLatestPublicRolls),
    });

    expect(
      await screen.findByText(/Ouvrez l'écran de table depuis l'écran du maître du jeu/),
    ).toBeInTheDocument();
    expect(getScene).not.toHaveBeenCalled();
    expect(listLatestPublicRolls).not.toHaveBeenCalled();
    router.dispose();
  });

  it('explains that a revoked link no longer works, without a retry button', async () => {
    const getScene = vi
      .fn<PlayerSceneRepository['getScene']>()
      .mockRejectedValue(mockApiError(401, 'The display token is not valid.', '/scene'));
    const { router } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerScenes: sceneRepository(getScene),
    });

    const alert = await screen.findByRole('alert', {}, { timeout: PAGE_LOAD_TIMEOUT_MS });
    expect(alert).toHaveTextContent(DISPLAY_LINK_INVALID_MESSAGE);
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
    router.dispose();
  });

  it('keeps the last table shown when a refresh fails', async () => {
    const getScene = vi
      .fn<PlayerSceneRepository['getScene']>()
      .mockResolvedValueOnce(demoScene)
      .mockRejectedValue(new Error('network down'));
    const { router, queryClient } = renderRoute(`/vue-joueurs/${campaignId}#display-token`, {
      playerScenes: sceneRepository(getScene),
    });

    expect(
      await screen.findByText('Round 2 · Au tour de Mira', {}, { timeout: PAGE_LOAD_TIMEOUT_MS }),
    ).toBeInTheDocument();
    await act(() => queryClient.refetchQueries({ queryKey: ['player-display-scene'] }));

    expect(
      await screen.findByText(
        'La dernière mise à jour a échoué : nouvel essai dans quelques secondes.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Round 2 · Au tour de Mira')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    router.dispose();
  });
});
