import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileView } from '../views/ProfileView';
import {
  useProfile,
  type ProfileCharacter,
  type ProfileScreenState,
} from '../viewModels/useProfile';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { TEST_USER } from './fixtures';

vi.mock('../viewModels/useProfile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../viewModels/useProfile')>()),
  useProfile: vi.fn(),
}));

const mockedUseProfile = vi.mocked(useProfile);

const MIRA: ProfileCharacter = {
  id: '00000000-0000-4000-8000-000000000021',
  name: 'Mira',
  summary: 'Haut-elfe · Rôdeuse · niveau 3',
  campaign: 'Les Brumes du Nord',
  isDraft: false,
  sheetPath: '/personnages/00000000-0000-4000-8000-000000000021',
};

const TOBIN: ProfileCharacter = {
  id: '00000000-0000-4000-8000-000000000022',
  name: 'Tobin',
  summary: 'niveau 1',
  campaign: 'Sans campagne',
  isDraft: true,
  sheetPath: '/personnages/00000000-0000-4000-8000-000000000022',
};

function profile(overrides: Partial<ProfileScreenState> = {}): ProfileScreenState {
  return {
    user: TEST_USER,
    characters: [MIRA, TOBIN],
    isLoadingCharacters: false,
    charactersError: null,
    retryCharacters: vi.fn(),
    hasMoreCharacters: false,
    isLoadingMoreCharacters: false,
    loadMoreError: null,
    loadMoreCharacters: vi.fn(),
    ...overrides,
  };
}

function renderView(state: ProfileScreenState) {
  mockedUseProfile.mockReturnValue(state);
  return render(<ProfileView />);
}

function charactersSection() {
  return screen.getByRole('region', { name: 'Mes personnages' });
}

beforeEach(() => {
  mockedUseProfile.mockReset();
});

describe('ProfileView', () => {
  it('shows the username, the membership date and a link to edit the profile', () => {
    renderView(profile());

    expect(
      screen.getByRole('heading', { level: 1, name: 'Profil de RolePlayMaster' }),
    ).toBeVisible();
    expect(screen.getByText('octobre 2026')).toHaveAttribute('datetime', '2026-10-02T18:15:00Z');
    expect(screen.getByText(/Membre depuis/)).toHaveTextContent('Membre depuis octobre 2026');
    expect(screen.getByRole('link', { name: 'Modifier le profil' })).toHaveAttribute(
      'href',
      '/parametres',
    );
  });

  it('lists the characters with their summary, campaign and a link to their sheet', () => {
    renderView(profile());

    const items = within(charactersSection()).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByRole('heading', { level: 3, name: 'Mira' })).toBeVisible();
    expect(items[0]).toHaveTextContent('Haut-elfe · Rôdeuse · niveau 3 · Les Brumes du Nord');
    expect(screen.getByRole('link', { name: 'Fiche de Mira' })).toHaveAttribute(
      'href',
      MIRA.sheetPath,
    );
    expect(within(items[0]!).queryByText('Brouillon')).not.toBeInTheDocument();
  });

  it('marks a draft in words and shows a character without campaign', () => {
    renderView(profile());

    const tobin = within(charactersSection()).getAllByRole('listitem')[1]!;
    expect(within(tobin).getByText('Brouillon')).toBeVisible();
    expect(tobin).toHaveTextContent('niveau 1 · Sans campagne');
    expect(screen.getByRole('link', { name: 'Fiche de Tobin' })).toBeVisible();
  });

  it('offers to create a new character', () => {
    renderView(profile());

    expect(
      within(charactersSection()).getByRole('link', { name: 'Créer un personnage' }),
    ).toHaveAttribute('href', '/personnages/nouveau');
  });

  it('says when there is no character yet', () => {
    renderView(profile({ characters: [] }));

    expect(
      within(charactersSection()).getByText("Vous n'avez pas encore de personnage."),
    ).toBeVisible();
    expect(within(charactersSection()).queryByRole('list')).not.toBeInTheDocument();
  });

  it('shows the loading of the characters', () => {
    renderView(profile({ characters: [], isLoadingCharacters: true }));

    expect(screen.getByText('Chargement de vos personnages…')).toBeVisible();
    expect(screen.queryByText("Vous n'avez pas encore de personnage.")).not.toBeInTheDocument();
  });

  it('shows the error and retries on demand', async () => {
    const user = userEvent.setup();
    const state = profile({ characters: [], charactersError: 'Impossible de charger.' });
    renderView(state);

    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de charger.');
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(state.retryCharacters).toHaveBeenCalledTimes(1);
  });

  it('loads more characters on demand', async () => {
    const user = userEvent.setup();
    const state = profile({ hasMoreCharacters: true });
    renderView(state);

    await user.click(screen.getByRole('button', { name: 'Afficher plus de personnages' }));

    expect(state.loadMoreCharacters).toHaveBeenCalledTimes(1);
  });

  it('does not move the focus when the screen opens', () => {
    renderView(profile());

    expect(document.body).toHaveFocus();
  });

  it('has no axe violation, with characters, without and with an error', async () => {
    const { container } = renderView(profile());
    await expectNoAxeViolationsInBothPalettes(container);

    mockedUseProfile.mockReturnValue(
      profile({ characters: [], charactersError: 'Erreur', hasMoreCharacters: true }),
    );
    const withError = render(<ProfileView />);
    await expectNoAxeViolationsInBothPalettes(withError.container);
  });
});
