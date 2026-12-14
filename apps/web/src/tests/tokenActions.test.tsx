import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { renderRoute } from './renderRoute';

const TABLE_PATH = `/campagnes/${MOCK_DEMO_IDS.gameMasterCampaign}`;
const LOAD_TIMEOUT = { timeout: 5_000 };

async function renderTable() {
  const rendered = renderRoute(TABLE_PATH);
  await screen.findByRole('heading', { level: 1, name: 'La Mine perdue' }, LOAD_TIMEOUT);
  const initiative = await screen.findByRole('list', { name: /Initiative/ }, LOAD_TIMEOUT);
  await within(initiative).findByText('Arwen', undefined, LOAD_TIMEOUT);
  return { ...rendered, user: userEvent.setup() };
}

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

function mapTokens(): HTMLElement {
  return screen.getByRole('list', { name: 'Pions de la carte' });
}

function tokenButton(name: RegExp): HTMLElement {
  return within(mapTokens()).getByRole('button', { name });
}

async function openMenuOf(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(within(mapTokens()).getByRole('button', { name: `Actions sur ${name}` }));
  return screen.findByRole('menu', { name: `Actions sur ${name}` });
}

describe('token actions on the game master map', () => {
  it('lists the tokens of the map as buttons that select them', async () => {
    const { user } = await renderTable();

    const arwen = tokenButton(/^Arwen, allié/);
    expect(arwen).toHaveAttribute('aria-pressed', 'false');
    expect(tokenButton(/^Rat des cendres \(caché\), ennemi/)).toBeVisible();

    await user.click(arwen);

    expect(arwen).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens the actions of a token with Shift+F10, ranks the attacks by reach, and gives the focus back', async () => {
    const { user } = await renderTable();
    const arwen = tokenButton(/^Arwen, allié/);
    arwen.focus();

    await user.keyboard('{Shift>}{F10}{/Shift}');

    const menu = await screen.findByRole('menu', { name: 'Actions sur Arwen' });
    expect(menu).toHaveAccessibleDescription('Gorak agit : c’est son tour.');
    const club = await within(
      within(menu).getByRole('group', { name: 'Corps à corps' }),
    ).findByRole('menuitem', { name: 'Gourdin' }, LOAD_TIMEOUT);
    expect(club).toHaveAttribute('aria-disabled', 'true');
    expect(club).toHaveAccessibleDescription("hors d'allonge : cible à 6 m, allonge 1,5 m");
    const javelin = within(within(menu).getByRole('group', { name: 'À distance' })).getByRole(
      'menuitem',
      { name: 'Javelot' },
    );
    expect(javelin).toHaveAccessibleDescription('portée 9 m');
    expect(javelin).not.toHaveAttribute('aria-disabled');
    expect(within(menu).getAllByRole('menuitem')[0]).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(javelin).toHaveFocus();
    await user.keyboard('{End}');
    expect(within(menu).getAllByRole('menuitem').at(-1)).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(arwen).toHaveFocus();
  });

  it('opens the same menu with the Menu key', async () => {
    const { user } = await renderTable();
    tokenButton(/^Borin, allié/).focus();

    await user.keyboard('{ContextMenu}');

    expect(await screen.findByRole('menu', { name: 'Actions sur Borin' })).toBeVisible();
  });

  it('proposes the attack chosen in the menu, for the GM to validate', async () => {
    const { user } = await renderTable();
    const menu = await openMenuOf(user, 'Arwen');

    await user.click(await within(menu).findByRole('menuitem', { name: 'Javelot' }, LOAD_TIMEOUT));

    const pending = screen.getByRole('region', { name: 'Actions en attente de validation' });
    const apply = await within(pending).findByRole('button', { name: 'Appliquer' }, LOAD_TIMEOUT);
    expect(apply).toHaveAccessibleDescription(/^Gorak · /);
  });

  it('does nothing when an attack out of reach is chosen', async () => {
    const { user } = await renderTable();
    const menu = await openMenuOf(user, 'Arwen');

    await user.click(await within(menu).findByRole('menuitem', { name: 'Gourdin' }, LOAD_TIMEOUT));

    expect(menu).toBeInTheDocument();
    const pending = screen.getByRole('region', { name: 'Actions en attente de validation' });
    expect(within(pending).queryByRole('button', { name: 'Appliquer' })).not.toBeInTheDocument();
  });

  it('moves a token with the keyboard aim, and refuses a cell taken by another token', async () => {
    const { user } = await renderTable();
    tokenButton(/^Borin, allié/).focus();
    const aim = document.querySelector('.map-canvas__aim');

    await user.keyboard('{Enter}{ArrowUp}{ArrowUp}');
    expect(aim).toHaveTextContent(/^Case visée : C4 : 2 cases, 3 m\./);
    await user.keyboard('{Enter}');
    const tokens = mapTokens().closest('.map-canvas__tokens') as HTMLElement;
    expect(await within(tokens).findByRole('alert')).toHaveTextContent(
      'Cette case est déjà occupée par un autre pion.',
    );

    await user.keyboard('{Enter}{ArrowDown}{Escape}');
    expect(aim).toBeEmptyDOMElement();

    await user.keyboard('{Enter}{ArrowDown}{Enter}');
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Borin déplacé en C7.'));
  });

  it('hides a creature from the players from its menu', async () => {
    const { user } = await renderTable();
    const menu = await openMenuOf(user, 'Gorak');
    expect(menu).toHaveAccessibleDescription(
      'C’est le tour de Gorak : ouvrez le menu de sa cible.',
    );

    await user.click(within(menu).getByRole('menuitem', { name: 'Cacher aux joueurs' }));

    await waitFor(() => expect(pageStatus()).toHaveTextContent('Gorak est caché aux joueurs.'));
    expect(
      await within(mapTokens()).findByRole('button', { name: /^Gorak \(caché\)/ }),
    ).toBeVisible();
  });

  it('opens the effect window with the token already chosen as its target', async () => {
    const { user } = await renderTable();
    const menu = await openMenuOf(user, 'Arwen');

    await user.click(within(menu).getByRole('menuitem', { name: 'Ajouter un effet…' }));

    const dialog = await screen.findByRole('dialog', { name: 'Ajouter un effet' });
    expect(within(dialog).getByRole('checkbox', { name: 'Arwen' })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Borin' })).not.toBeChecked();
  });
});
