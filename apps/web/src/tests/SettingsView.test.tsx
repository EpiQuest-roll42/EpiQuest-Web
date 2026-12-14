import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createMockAuthRepository } from '../models/repositories/mockAuthRepository';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
import {
  createMockUserState,
  MOCK_USER,
  MOCK_USER_PASSWORD,
} from '../models/repositories/mockUserState';
import { PASSWORD_CHANGED_MESSAGE } from '../viewModels/useChangePassword';
import { USERNAME_SAVED_MESSAGE } from '../viewModels/useChangeUsername';
import { signOutReasonQueryKey } from '../viewModels/useSession';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { renderRoute } from './renderRoute';

async function renderSettings() {
  const state = createMockUserState();
  const rendered = renderRoute('/parametres', {
    auth: createMockAuthRepository(state),
    session: createMockSessionRepository(undefined, state),
    users: createMockUserRepository(state),
  });
  await screen.findByRole('heading', { level: 1, name: 'Paramètres' });
  return { ...rendered, state, user: userEvent.setup() };
}

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

function passwordInput(name: RegExp, container: HTMLElement = document.body): HTMLInputElement {
  const input = [...container.querySelectorAll('input')].find((element) =>
    name.test(element.labels?.[0]?.textContent ?? ''),
  );
  if (input === undefined) throw new Error(`No password field named ${name}.`);
  return input;
}

describe('SettingsView', () => {
  it('groups the profile, display and account settings under titled sections, without a palette', async () => {
    const { router } = await renderSettings();

    expect(screen.getByRole('region', { name: 'Profil' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Affichage' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Compte et sécurité' })).toBeVisible();
    const sections = screen.getByRole('navigation', { name: 'Sections des paramètres' });
    expect(
      within(sections)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['#profil', '#affichage', '#compte-et-securite']);
    expect(screen.getByRole('link', { name: 'Voir mon profil' })).toHaveAttribute(
      'href',
      '/profil',
    );
    expect(screen.queryByRole('region', { name: 'Accessibilité' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.getByText(MOCK_USER.email)).toBeVisible();
    router.dispose();
  });

  it('turns the 3D dice off, remembers it and announces it', async () => {
    const { router, user } = await renderSettings();
    const toggle = screen.getByRole('checkbox', {
      name: 'Faire rouler les dés en 3D à chaque jet',
    });

    expect(toggle).toBeChecked();
    expect(toggle).toHaveAccessibleDescription(/Le résultat reste toujours écrit/);
    await user.click(toggle);

    expect(toggle).not.toBeChecked();
    expect(pageStatus()).toHaveTextContent('Animation des dés coupée.');
    expect(window.localStorage.getItem('lanterne.animationDes')).toBe('non');
    await user.click(toggle);
    expect(pageStatus()).toHaveTextContent('Animation des dés activée.');
    window.localStorage.removeItem('lanterne.animationDes');
    router.dispose();
  });

  it('says that the dice never roll when the device asks for less motion', async () => {
    vi.stubGlobal('matchMedia', (query: string): Partial<MediaQueryList> => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const { router } = await renderSettings();

    expect(
      screen.getByRole('checkbox', { name: 'Faire rouler les dés en 3D à chaque jet' }),
    ).toHaveAccessibleDescription(/demande moins d'animations/);
    router.dispose();
  });

  it('is reached from the account menu, and not from the main navigation', async () => {
    const { user, router } = await renderSettings();
    const navigation = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(navigation).queryByRole('link', { name: 'Paramètres' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: `Menu du compte ${MOCK_USER.username}` }));

    expect(screen.getByRole('link', { name: 'Paramètres' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByRole('link', { name: 'Rejoindre une campagne' })).not.toBeInTheDocument();
    router.dispose();
  });

  it('changes the username, announces it and shows it in the account menu at once', async () => {
    const { user, state, router } = await renderSettings();
    const field = screen.getByRole('textbox', { name: /Pseudo/ });
    expect(field).toHaveValue(MOCK_USER.username);

    await user.clear(field);
    await user.type(field, 'NouveauPseudo');
    await user.click(screen.getByRole('button', { name: 'Enregistrer le pseudo' }));

    await waitFor(() => expect(pageStatus()).toHaveTextContent(USERNAME_SAVED_MESSAGE));
    expect(screen.getByRole('button', { name: 'Menu du compte NouveauPseudo' })).toBeVisible();
    expect(state.accounts.get(MOCK_USER.id)?.user.username).toBe('NouveauPseudo');
    router.dispose();
  });

  it('shows the email address, which cannot be changed', async () => {
    const { router } = await renderSettings();

    expect(screen.getByText(MOCK_USER.email)).toBeVisible();
    expect(screen.queryByRole('button', { name: /adresse e-mail/ })).not.toBeInTheDocument();
    router.dispose();
  });

  describe('password', () => {
    it('warns that the other sessions will be closed, then changes the password', async () => {
      const { user, state, router } = await renderSettings();
      expect(screen.getByText('Vos autres sessions seront fermées.')).toBeVisible();

      await user.type(passwordInput(/Mot de passe actuel/), MOCK_USER_PASSWORD);
      await user.type(passwordInput(/Nouveau mot de passe/), 'Un-nouveau-secret-42');
      await user.click(screen.getByRole('button', { name: 'Mettre à jour le mot de passe' }));

      await waitFor(() => expect(pageStatus()).toHaveTextContent(PASSWORD_CHANGED_MESSAGE));
      expect(passwordInput(/Mot de passe actuel/)).toHaveValue('');
      expect(passwordInput(/Nouveau mot de passe/)).toHaveValue('');
      expect(state.accounts.get(MOCK_USER.id)?.password).toBe('Un-nouveau-secret-42');
      router.dispose();
    });

    it('can show the typed password', async () => {
      const { user, router } = await renderSettings();
      const field = passwordInput(/Nouveau mot de passe/);

      await user.click(screen.getByRole('button', { name: 'Afficher : Nouveau mot de passe' }));

      expect(field).toHaveAttribute('type', 'text');
      router.dispose();
    });
  });

  it('signs out, then shows the login page with a message', async () => {
    const { user, state, router, queryClient } = await renderSettings();

    await user.click(screen.getByRole('button', { name: 'Se déconnecter' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/connexion');
    expect(router.state.location.state).toEqual({ signedOut: 'logout' });
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Déconnexion effectuée.'));
    expect(state.currentUserId).toBeNull();
    expect(queryClient.getQueryData(signOutReasonQueryKey)).toBeUndefined();
    router.dispose();
  });

  describe('account deletion', () => {
    it('asks for the password in a confirmation dialog, and cancels without deleting', async () => {
      const { user, state, router } = await renderSettings();
      const remove = screen.getByRole('button', { name: 'Supprimer mon compte' });

      await user.click(remove);
      const dialog = screen.getByRole('dialog', { name: 'Supprimer mon compte ?' });
      expect(dialog).toHaveAccessibleDescription(/supprimés définitivement/);
      expect(passwordInput(/Mot de passe actuel/, dialog)).toHaveFocus();
      await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(remove).toHaveFocus();
      expect(state.accounts.has(MOCK_USER.id)).toBe(true);
      router.dispose();
    });

    it('deletes the account after the password, then shows the login page', async () => {
      const { user, state, router } = await renderSettings();
      await user.click(screen.getByRole('button', { name: 'Supprimer mon compte' }));
      const dialog = screen.getByRole('dialog');

      await user.type(passwordInput(/Mot de passe actuel/, dialog), MOCK_USER_PASSWORD);
      await user.click(within(dialog).getByRole('button', { name: 'Supprimer définitivement' }));

      expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeVisible();
      await waitFor(() => expect(pageStatus()).toHaveTextContent('Compte supprimé.'));
      expect(state.accounts.has(MOCK_USER.id)).toBe(false);
      router.dispose();
    });
  });

  it('has no axe violations, with a dialog open, in both palettes', async () => {
    const { user, router } = await renderSettings();
    await user.click(screen.getByRole('button', { name: 'Supprimer mon compte' }));

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    router.dispose();
  });
});
