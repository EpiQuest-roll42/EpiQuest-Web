import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { createMockSceneRepository } from '../models/repositories/mockTableRepositories';
import { createMockTableState } from '../models/repositories/mockTableState';
import { REST_DURING_COMBAT } from '../viewModels/usePlayerGame';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { renderRoute } from './renderRoute';

const LOAD = { timeout: 5_000 };
const GAME_PATH = `/campagnes/${MOCK_DEMO_IDS.playerCampaign}/partie`;

async function renderGame(path = GAME_PATH) {
  const rendered = renderRoute(path);
  await screen.findByRole('heading', { level: 1, name: 'Les Brumes du Nord' }, LOAD);
  return { ...rendered, user: userEvent.setup() };
}

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

describe('PlayerGameView', () => {
  it('shows the session, the map, the revealed document and the quick sheet', async () => {
    await renderGame();

    expect(await screen.findByText('Séance 2', {}, LOAD)).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: 'Carte' })).toBeVisible();
    const shown = screen.getByRole('region', { name: 'Carte au trésor déchirée' });
    expect(within(shown).getByText('Document révélé')).toBeVisible();
    expect(await screen.findByText('21 PV sur 28', {}, LOAD)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ouvrir ma fiche' })).toHaveAttribute(
      'href',
      `/personnages/${MOCK_DEMO_IDS.character}`,
    );
  });

  it('never shows what is hidden from the players', async () => {
    await renderGame();
    await screen.findByText('Séance 2', {}, LOAD);
    await screen.findByText(/Mira · Test de compétence/, {}, LOAD);

    const page = document.body.textContent ?? '';
    expect(page).not.toContain('Spectre du phare');
    expect(page).not.toContain('Journal du gardien');
    expect(page).not.toContain('piégée');
    expect(page).not.toContain('Kaelen');
    expect(page).not.toContain('jet caché');
  });

  it('builds the expression with the dice tray and rolls only on Lancer', async () => {
    const { user } = await renderGame();
    const expression = screen.getByRole('textbox', { name: 'Expression' });
    const tray = screen.getByRole('group', { name: "Ajouter un dé à l'expression" });

    await user.click(within(tray).getByRole('button', { name: 'd6' }));
    await user.click(within(tray).getByRole('button', { name: 'd6' }));
    await user.click(within(tray).getByRole('button', { name: 'd20' }));

    expect(expression).toHaveValue('2d6+1d20');
    expect(screen.queryByRole('group', { name: 'Dernier jet' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Lancer' }));

    const last = await screen.findByRole('group', { name: 'Dernier jet' }, LOAD);
    expect(within(last).getByText('2d6+1d20')).toBeVisible();
  });

  it('starts a new expression after typing, and empties it with Effacer', async () => {
    const { user } = await renderGame();
    const expression = screen.getByRole('textbox', { name: 'Expression' });
    const tray = screen.getByRole('group', { name: "Ajouter un dé à l'expression" });

    await user.click(within(tray).getByRole('button', { name: 'd8' }));
    expect(expression).toHaveValue('1d8');

    await user.click(within(tray).getByRole('button', { name: 'Effacer' }));
    expect(expression).toHaveValue('');

    await user.type(expression, '1d20+3');
    await user.click(within(tray).getByRole('button', { name: 'd4' }));
    expect(expression).toHaveValue('1d4');
  });

  it('rolls the dice on the server, announces the result and adds it to the journal', async () => {
    const { user } = await renderGame();
    const expression = screen.getByRole('textbox', { name: 'Expression' });

    await user.clear(expression);
    await user.type(expression, '2d6+1');
    await user.click(screen.getByRole('radio', { name: 'Privé' }));
    await user.click(screen.getByRole('button', { name: 'Lancer' }));

    const last = await screen.findByRole('group', { name: 'Dernier jet' }, LOAD);
    expect(within(last).getByText('2d6+1')).toBeVisible();
    expect(pageStatus()).toHaveTextContent(/^Jet libre : \d+ \(2d6\+1, .*\), jet privé\.$/);
    expect(await screen.findByText(/Mira · Jet libre : 2d6\+1 = \d+/, {}, LOAD)).toBeVisible();
    expect(screen.queryByRole('radio', { name: 'Caché' })).not.toBeInTheDocument();
  });

  it('shows my sheet: hit points, abilities, resources and effects', async () => {
    await renderGame();
    const sheet = await screen.findByRole('region', { name: 'Mira' }, LOAD);

    expect(await within(sheet).findByText('21 PV sur 28', {}, LOAD)).toBeVisible();
    expect(within(sheet).getByText('Voyageur · Gardien · niveau 3')).toBeVisible();
    const abilities = within(sheet).getAllByRole('definition');
    expect(abilities.length).toBeGreaterThan(6);
    expect(within(sheet).getByText('Force')).toHaveClass('visually-hidden');
    expect(within(sheet).getByText('2 sur 3 (d10)')).toBeVisible();
    expect(within(sheet).getByText('Bénédiction du phare')).toBeVisible();
    expect(within(sheet).getByText('8 rounds restants')).toBeVisible();
  });

  it('takes a short rest from the game screen and announces the hit points regained', async () => {
    const { user } = await renderGame();
    const sheet = await screen.findByRole('region', { name: 'Mira' }, LOAD);
    await within(sheet).findByText('21 PV sur 28', {}, LOAD);

    await user.click(within(sheet).getByRole('button', { name: 'Repos court' }));
    const dialog = await screen.findByRole('dialog', { name: 'Repos court' }, LOAD);
    await user.selectOptions(
      within(dialog).getByRole('combobox', { name: 'Dés de vie à dépenser' }),
      '1',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Prendre un repos court' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent(
        /^Repos court terminé : \d+ PV récupérés, \d+ PV sur 28\.$/,
      ),
    );
    expect(within(sheet).getByText('1 sur 3 (d10)')).toBeVisible();
  });

  it('offers no rest while a combat is running', async () => {
    const base = createMockSceneRepository(createMockTableState());
    renderRoute(GAME_PATH, {
      scenes: {
        ...base,
        getScene: async (campaignId) => ({ ...(await base.getScene(campaignId)), round: 2 }),
      },
    });
    const sheet = await screen.findByRole('region', { name: 'Mira' }, LOAD);

    expect(await within(sheet).findByText(REST_DURING_COMBAT, {}, LOAD)).toBeVisible();
    expect(within(sheet).queryByRole('button', { name: 'Repos court' })).not.toBeInTheDocument();
  });

  it('explains an invalid expression next to the field', async () => {
    const { user } = await renderGame();
    const expression = screen.getByRole('textbox', { name: 'Expression' });

    await user.clear(expression);
    await user.type(expression, '2d');
    await user.click(screen.getByRole('button', { name: 'Lancer' }));

    await waitFor(() => expect(expression).toHaveAccessibleDescription(/Expression invalide/));
  });

  it('says when no session is open', async () => {
    renderRoute(`/campagnes/${MOCK_DEMO_IDS.soloPlayerCampaign}/partie`);

    expect(await screen.findByText('Pas de séance en cours', {}, LOAD)).toBeVisible();
    expect(screen.getByText('Aucune carte affichée pour le moment.')).toBeVisible();
  });

  it('has no axe violations, in both palettes', async () => {
    const { router } = await renderGame();
    await screen.findByText('21 PV sur 28', {}, LOAD);

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    router.dispose();
  });
});
