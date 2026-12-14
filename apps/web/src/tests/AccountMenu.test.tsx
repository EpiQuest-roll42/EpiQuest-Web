import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { TEST_USER } from './fixtures';
import { renderRoute } from './renderRoute';

const BUTTON_NAME = `Menu du compte ${TEST_USER.username}`;

async function renderWithMenu(path = '/campagnes') {
  const rendered = renderRoute(path);
  const button = await screen.findByRole('button', { name: BUTTON_NAME });
  return { ...rendered, button, user: userEvent.setup() };
}

function panel(button: HTMLElement): HTMLElement {
  const panelId = button.getAttribute('aria-controls');
  const element = panelId === null ? null : document.getElementById(panelId);
  if (element === null) throw new Error('The account menu controls no element.');
  return element;
}

describe('account menu', () => {
  it('shows the initials and the name of the account', async () => {
    const { button, router } = await renderWithMenu();

    expect(button).toHaveTextContent('RO');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(panel(button)).not.toBeVisible();
    const navigation = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(
      within(navigation)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Mes campagnes', 'Bestiaire']);
    router.dispose();
  });

  it('opens with the keyboard and leads to the profile, the settings or the about page', async () => {
    const { button, user, router } = await renderWithMenu();
    button.focus();

    await user.keyboard('{Enter}');

    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(panel(button))
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Profil', 'Paramètres', 'À propos']);
    await user.tab();
    expect(screen.getByRole('link', { name: 'Profil' })).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(
      await screen.findByRole('heading', { level: 1, name: `Profil de ${TEST_USER.username}` }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe('/profil');
    expect(screen.getByRole('button', { name: BUTTON_NAME })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    router.dispose();
  });

  it('closes with Escape and gives the focus back to its button', async () => {
    const { button, user, router } = await renderWithMenu();

    await user.click(button);
    await user.tab();
    await user.keyboard('{Escape}');

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
    router.dispose();
  });

  it('closes when the focus or a click leaves it', async () => {
    const { button, user, router } = await renderWithMenu();

    await user.click(button);
    await user.tab();
    await user.tab();
    await user.tab();
    await user.tab();
    expect(button).toHaveAttribute('aria-expanded', 'false');

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('main'));
    expect(button).toHaveAttribute('aria-expanded', 'false');
    router.dispose();
  });

  it('marks the current page in the menu', async () => {
    const { button, user, router } = await renderWithMenu('/parametres');

    await user.click(button);

    expect(within(panel(button)).getByRole('link', { name: 'Paramètres' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(panel(button)).getByRole('link', { name: 'Profil' })).not.toHaveAttribute(
      'aria-current',
    );
    router.dispose();
  });

  it('is not shown to a visitor who is not signed in', async () => {
    const { router } = renderRoute('/adresse-inconnue', {
      session: createMockSessionRepository(null),
    });

    await screen.findByRole('heading', { name: 'Page introuvable' });
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Menu du compte/ })).not.toBeInTheDocument(),
    );
    router.dispose();
  });

  it('has no axe violation once open, in both palettes', async () => {
    const { button, user, router } = await renderWithMenu();
    await waitFor(() => expect(screen.queryByText(/chargement/i)).not.toBeInTheDocument());

    await user.click(button);

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    router.dispose();
  });
});
