import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RouteStatusProvider } from '../app/RouteStatusProvider';
import { RouteStatusRegion } from '../app/layout/RouteStatusRegion';
import { ProfileView } from '../views/ProfileView';
import {
  USERNAME_SAVED_MESSAGE,
  useProfile,
  type ProfileScreenState,
} from '../viewModels/useProfile';
import { USERNAME_HELP } from '../viewModels/usernameRules';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { TEST_USER as user } from './fixtures';
import { renderWithProviders } from './renderRoute';

vi.mock('../viewModels/useProfile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../viewModels/useProfile')>()),
  useProfile: vi.fn(),
}));

const mockedUseProfile = vi.mocked(useProfile);

function profile(overrides: Partial<ProfileScreenState> = {}): ProfileScreenState {
  return {
    user,
    username: 'RolePlayMaster',
    setUsername: vi.fn(),
    usernameError: null,
    formError: null,
    isSaving: false,
    focusRequest: null,
    saveUsername: vi.fn(),
    ...overrides,
  };
}

function renderView(state: ProfileScreenState) {
  mockedUseProfile.mockReturnValue(state);
  return render(<ProfileView />);
}

function usernameField() {
  return screen.getByRole('textbox', { name: /Pseudo/ });
}

beforeEach(() => {
  mockedUseProfile.mockReset();
});

describe('ProfileView', () => {
  it('shows the username, the email address and the account creation date', () => {
    renderView(profile());

    expect(screen.getByRole('heading', { level: 1, name: 'Profil' })).toBeVisible();
    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Pseudo',
      'Adresse e-mail',
      'Membre depuis',
    ]);
    expect(screen.getAllByRole('definition').map((definition) => definition.textContent)).toEqual([
      'RolePlayMaster',
      'roleplaymaster@example.test',
      'octobre 2026',
    ]);
    expect(screen.getByText('octobre 2026')).toHaveAttribute('datetime', '2026-10-02T18:15:00Z');
  });

  it('prefills the username field, with its purpose and the rules of the contract', () => {
    renderView(profile());

    expect(usernameField()).toHaveValue('RolePlayMaster');
    expect(usernameField()).toBeRequired();
    expect(usernameField()).toHaveAttribute('autocomplete', 'username');
    expect(usernameField()).toHaveAccessibleDescription(USERNAME_HELP);
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeVisible();
  });

  it('passes what is typed to the ViewModel and saves with Enter', async () => {
    const user = userEvent.setup();
    const state = profile({ username: '' });
    renderView(state);

    await user.type(usernameField(), 'N');
    await user.keyboard('{Enter}');

    expect(state.setUsername).toHaveBeenCalledWith('N');
    expect(state.saveUsername).toHaveBeenCalledTimes(1);
  });

  it('ties the error to the field, which takes the focus', () => {
    renderView(
      profile({
        username: 'CapitaineAzur',
        usernameError: 'Ce pseudo est déjà utilisé.',
        focusRequest: { target: 'username' },
      }),
    );

    expect(usernameField()).toHaveAttribute('aria-invalid', 'true');
    expect(usernameField()).toHaveAccessibleDescription(
      `${USERNAME_HELP} Ce pseudo est déjà utilisé.`,
    );
    expect(usernameField()).toHaveFocus();
  });

  it('moves the focus to the message of the form', () => {
    renderView(
      profile({
        formError: 'Trop de tentatives, réessayez plus tard.',
        focusRequest: { target: 'form' },
      }),
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Trop de tentatives');
    expect(screen.getByRole('alert')).toHaveFocus();
  });

  it('does not move the focus when the screen opens', () => {
    renderView(profile());

    expect(document.body).toHaveFocus();
  });

  it('marks Enregistrer as busy while saving', () => {
    renderView(profile({ isSaving: true }));

    expect(screen.getByRole('button', { name: 'Enregistrer' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('announces the saved username in the status region of the page', async () => {
    const actual = await vi.importActual<typeof import('../viewModels/useProfile')>(
      '../viewModels/useProfile',
    );
    mockedUseProfile.mockImplementation(actual.useProfile);
    const keyboard = userEvent.setup();
    renderWithProviders(
      <RouteStatusProvider>
        <RouteStatusRegion />
        <ProfileView />
      </RouteStatusProvider>,
    );
    await waitFor(() => expect(usernameField()).toHaveValue('RolePlayMaster'));

    await keyboard.clear(usernameField());
    await keyboard.type(usernameField(), 'NouveauPseudo{Enter}');

    expect(await screen.findByText(USERNAME_SAVED_MESSAGE)).toHaveAttribute('role', 'status');
    expect(screen.getAllByRole('definition')[0]).toHaveTextContent('NouveauPseudo');
  });

  it('has no axe violation, with or without an error', async () => {
    const { container } = renderView(profile());
    await expectNoAxeViolationsInBothPalettes(container);

    mockedUseProfile.mockReturnValue(
      profile({ usernameError: 'Ce pseudo est déjà utilisé.', formError: 'Erreur' }),
    );
    const withErrors = render(<ProfileView />);
    await expectNoAxeViolationsInBothPalettes(withErrors.container);
  });
});
