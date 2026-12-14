import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { renderRoute } from './renderRoute';

const LOAD = { timeout: 5_000 };
const GM_CAMPAIGN = MOCK_DEMO_IDS.gameMasterCampaign;
const PLAYER_CAMPAIGN = MOCK_DEMO_IDS.playerCampaign;

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

async function rejection(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
  }
  throw new Error('The promise was expected to fail with an ApiError.');
}

describe('mock campaign repository, campaign management', () => {
  it('lists the GM and the players, and keeps GM-only routes for the GM', async () => {
    const campaigns = createMockCampaignRepository();

    const { items } = await campaigns.listMembers(GM_CAMPAIGN);
    expect(items.map(({ user, role }) => `${user.username}:${role}`)).toEqual([
      'RolePlayMaster:gm',
      'Lysandre:player',
      'Brannoc:player',
    ]);
    expect((await rejection(campaigns.getInvitation(PLAYER_CAMPAIGN))).problem.status).toBe(403);
    expect((await rejection(campaigns.leave(GM_CAMPAIGN))).problem.errors?.[0]?.code).toBe(
      'gm_cannot_leave',
    );
  });

  it('refuses a character that plays in another campaign', async () => {
    const characters = createMockCharacterRepository();
    const campaigns = createMockCampaignRepository({ characters });

    const error = await rejection(
      campaigns.setMyCharacter(MOCK_DEMO_IDS.soloPlayerCampaign, {
        characterId: MOCK_DEMO_IDS.character,
      }),
    );

    expect(error.problem.errors?.[0]?.code).toBe('character_already_in_campaign');
  });
});

describe('CreateCampaignView', () => {
  it('checks the name, then opens the preparation of the new campaign', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/campagnes/nouvelle');
    await screen.findByRole('heading', { level: 1, name: 'Créer une campagne' }, LOAD);
    const name = screen.getByRole('textbox', { name: /^Nom de la campagne/ });

    await user.type(name, 'Ab');
    await user.click(screen.getByRole('button', { name: 'Créer la campagne' }));
    expect(name).toHaveAccessibleDescription(/Au moins 3 caractères\./);
    expect(name).toHaveFocus();

    await user.type(name, 'ysses');
    await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Sous la ville.');
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveAccessibleDescription(
      /14 sur 2000 caractères\./,
    );
    await user.click(screen.getByRole('button', { name: 'Créer la campagne' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Préparation : Carte' }, LOAD),
    ).toBeVisible();
    expect(router.state.location.pathname).toMatch(/^\/campagnes\/.+\/preparation$/);
    await waitFor(() => expect(pageStatus()).toHaveTextContent(/^Campagne créée\./));
    router.dispose();
  });
});

describe('LeaveCampaignView', () => {
  it('asks for a confirmation, leaves, then announces it on the campaign list', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute(`/campagnes/${PLAYER_CAMPAIGN}/quitter`);
    await screen.findByRole('heading', { level: 1, name: 'Quitter cette campagne ?' }, LOAD);

    await user.click(screen.getByRole('button', { name: 'Quitter la campagne' }));

    await screen.findByRole('heading', { level: 1, name: 'Mes campagnes' }, LOAD);
    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent('Vous avez quitté « Les Brumes du Nord ».'),
    );
    router.dispose();
  });

  it('sends the GM to the settings, where the campaign is deleted', async () => {
    const { router } = renderRoute(`/campagnes/${GM_CAMPAIGN}/quitter`);
    await screen.findByRole('heading', { level: 1, name: 'Quitter cette campagne ?' }, LOAD);

    expect(screen.queryByRole('button', { name: 'Quitter la campagne' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ouvrir les réglages' })).toHaveAttribute(
      'href',
      `/campagnes/${GM_CAMPAIGN}/preparation/reglages`,
    );
    router.dispose();
  });
});

describe('ChooseCharacterView', () => {
  it('offers the free characters and confirms the choice', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute(`/campagnes/${PLAYER_CAMPAIGN}/personnage`);
    await screen.findByRole('heading', { level: 1, name: 'Choisir mon personnage' }, LOAD);
    const group = await screen.findByRole('group', { name: 'Personnages disponibles' }, LOAD);

    const mira = within(group).getByRole('radio', { name: /^Mira \(personnage actuel\)/ });
    expect(mira).toBeChecked();
    expect(within(group).queryByRole('radio', { name: /^Tobin/ })).not.toBeInTheDocument();
    expect(within(group).queryByRole('radio', { name: /^Isolde/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmer' }));

    await screen.findByRole('heading', { level: 1, name: 'Mes campagnes' }, LOAD);
    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent('Mira joue maintenant dans « Les Brumes du Nord ».'),
    );
    router.dispose();
  });

  it('proposes to create a character when none is free', async () => {
    const { router } = renderRoute('/campagnes/00000000-0000-4000-8100-000000000003/personnage');

    expect(await screen.findByText(/^Aucun personnage disponible/, undefined, LOAD)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Créer un personnage' })).toHaveAttribute(
      'href',
      '/personnages/nouveau',
    );
    router.dispose();
  });
});

describe('preparation, players and invitations', () => {
  async function renderPlayers() {
    const user = userEvent.setup();
    const rendered = renderRoute(`/campagnes/${GM_CAMPAIGN}/preparation/joueurs`);
    await screen.findByRole(
      'heading',
      { level: 1, name: 'Préparation : Joueurs et invitations' },
      LOAD,
    );
    await screen.findByText('7KQ2M-9XMAT', undefined, LOAD);
    return { ...rendered, user };
  }

  it('copies the code and announces it', async () => {
    const { user, router } = await renderPlayers();

    await user.click(screen.getByRole('button', { name: 'Copier le code' }));

    await waitFor(() => expect(pageStatus()).toHaveTextContent('Code copié.'));
    expect(await navigator.clipboard.readText()).toBe('7KQ2M-9XMAT');
    router.dispose();
  });

  it('removes a player after a confirmation', async () => {
    const { user, router } = await renderPlayers();

    await user.click(screen.getByRole('button', { name: 'Retirer Brannoc' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Retirer Brannoc de la campagne ?',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Retirer le joueur' }));

    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent('Brannoc a été retiré de la campagne.'),
    );
    expect(screen.queryByText('Brannoc')).not.toBeInTheDocument();
    router.dispose();
  });

  it('has no axe violations, in both palettes', async () => {
    const { router } = await renderPlayers();

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    router.dispose();
  });
});

describe('preparation, settings', () => {
  it('renames the campaign, then deletes it after a confirmation', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute(`/campagnes/${GM_CAMPAIGN}/preparation/reglages`);
    const name = await screen.findByRole('textbox', { name: /^Nom de la campagne/ }, LOAD);
    await waitFor(() => expect(name).toHaveValue('La Mine perdue'));

    await user.clear(name);
    await user.type(name, 'La Mine retrouvée');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Réglages enregistrés.'));

    await user.click(screen.getByRole('button', { name: 'Supprimer la campagne' }));
    const dialog = await screen.findByRole('dialog', { name: 'Supprimer « La Mine retrouvée » ?' });
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer définitivement' }));

    await screen.findByRole('heading', { level: 1, name: 'Mes campagnes' }, LOAD);
    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent('La campagne « La Mine retrouvée » a été supprimée.'),
    );
    router.dispose();
  });
});
