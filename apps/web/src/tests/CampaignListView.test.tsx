import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LOADING_MESSAGE } from '../components/Button';
import { CampaignListView } from '../views/CampaignListView';
import { useCampaignList, type CampaignListScreenState } from '../viewModels/useCampaignList';
import {
  useInvitationCodeForm,
  type InvitationCodeFormState,
} from '../viewModels/useInvitationCodeForm';
import type { CampaignSummary } from '../models/api/schema';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { campaignSummary } from './campaignListFixtures';

vi.mock('../viewModels/useCampaignList', () => ({
  useCampaignList: vi.fn(),
}));

vi.mock('../viewModels/useInvitationCodeForm', () => ({
  useInvitationCodeForm: vi.fn(),
}));

const mockedUseCampaignList = vi.mocked(useCampaignList);
const mockedUseInvitationCodeForm = vi.mocked(useInvitationCodeForm);

const playerCampaign: CampaignSummary = {
  id: '00000000-0000-4000-8000-000000000012',
  name: 'Les Brumes du Nord',
  myRole: 'player',
  gm: { id: '00000000-0000-4000-8000-000000000099', username: 'GardienneDesBrumes' },
  playerCount: 4,
  myCharacter: {
    id: '00000000-0000-4000-8000-000000000021',
    name: 'Mira',
    status: 'active',
    level: 1,
    species: { id: 'mock-human', name: 'Voyageur' },
    class: { id: 'mock-guardian', name: 'Gardien' },
  },
  updatedAt: '2026-11-03T10:00:00Z',
};

function createScreenState(
  overrides: Partial<CampaignListScreenState> = {},
): CampaignListScreenState {
  return {
    campaigns: [],
    roleFilter: 'all',
    setRoleFilter: vi.fn(),
    isLoading: false,
    isRefreshing: false,
    error: null,
    refresh: vi.fn(async () => {}),
    hasMore: false,
    isLoadingMore: false,
    loadMoreError: null,
    loadMore: vi.fn(),
    ...overrides,
  };
}

function createFormState(
  overrides: Partial<InvitationCodeFormState> = {},
): InvitationCodeFormState {
  return {
    invitationCode: '',
    setInvitationCode: vi.fn(),
    invitationCodeError: null,
    focusRequest: null,
    submit: vi.fn(),
    ...overrides,
  };
}

function pageStatus(): HTMLElement {
  const status = screen
    .getAllByRole('status')
    .find((element) => !element.textContent?.includes(LOADING_MESSAGE));
  if (status === undefined) {
    throw new Error('La région de statut de la page est introuvable.');
  }
  return status;
}

describe('CampaignListView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseInvitationCodeForm.mockReturnValue(createFormState());
  });

  it('renders the loading state from the ViewModel', () => {
    mockedUseCampaignList.mockReturnValue(createScreenState({ isLoading: true }));

    render(<CampaignListView />);

    expect(pageStatus()).toHaveTextContent('Chargement des campagnes');
  });

  it('keeps the status region present and announces loaded campaigns', () => {
    mockedUseCampaignList.mockReturnValue(
      createScreenState({ campaigns: [{ ...campaignSummary, playerCount: 1 }] }),
    );

    render(<CampaignListView />);

    expect(pageStatus()).toHaveTextContent('1 campagne chargée');
    expect(screen.getByText('MJ : RolePlayMaster · 1 joueur')).toBeInTheDocument();
  });

  it('renders the empty state with a link to join a campaign', () => {
    mockedUseCampaignList.mockReturnValue(createScreenState());

    render(<CampaignListView />);

    expect(screen.getByText('Aucune campagne pour le moment.')).toBeInTheDocument();
    expect(pageStatus()).toHaveTextContent('Aucune campagne chargée');
    const joinLinks = screen.getAllByRole('link', { name: 'Rejoindre une campagne' });
    expect(joinLinks[0]).toHaveAttribute('href', '/rejoindre');
  });

  it('says which filter is empty', () => {
    mockedUseCampaignList.mockReturnValue(createScreenState({ roleFilter: 'gm' }));

    render(<CampaignListView />);

    expect(screen.getByText('Aucune campagne où tu es MJ.')).toBeInTheDocument();
  });

  it('keeps focus on the retry button until success, then focuses the heading', async () => {
    const user = userEvent.setup();
    const state = createScreenState({ error: 'Chargement impossible.' });
    mockedUseCampaignList.mockReturnValue(state);

    const { rerender } = render(<CampaignListView />);
    expect(screen.getByRole('alert')).toHaveTextContent('Chargement impossible.');

    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(state.refresh).toHaveBeenCalledOnce();

    mockedUseCampaignList.mockReturnValue(
      createScreenState({ error: 'Chargement impossible.', isRefreshing: true }),
    );
    rerender(<CampaignListView />);
    const retryButton = screen.getByRole('button', { name: 'Nouvelle tentative…' });
    expect(retryButton).toHaveAttribute('aria-disabled', 'true');
    expect(retryButton).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(state.refresh).toHaveBeenCalledOnce();

    mockedUseCampaignList.mockReturnValue(createScreenState({ campaigns: [campaignSummary] }));
    rerender(<CampaignListView />);
    expect(screen.getByRole('heading', { name: 'Mes campagnes' })).toHaveFocus();
  });

  it('announces an active retry through the Button, without disabling it', () => {
    mockedUseCampaignList.mockReturnValue(
      createScreenState({ error: 'Chargement impossible.', isRefreshing: true }),
    );

    render(<CampaignListView />);

    const retryButton = screen.getByRole('button', { name: 'Nouvelle tentative…' });
    expect(retryButton).toHaveAttribute('aria-busy', 'true');
    expect(retryButton).toHaveAttribute('aria-disabled', 'true');
    expect(retryButton).not.toBeDisabled();
    expect(screen.getByText(LOADING_MESSAGE)).toHaveAttribute('role', 'status');
  });

  it('gives each card a heading that links to its campaign', () => {
    mockedUseCampaignList.mockReturnValue(
      createScreenState({ campaigns: [campaignSummary, playerCampaign] }),
    );

    render(<CampaignListView />);

    const heading = screen.getByRole('heading', { level: 2, name: 'La Mine perdue' });
    expect(within(heading).getByRole('link')).toHaveAttribute(
      'href',
      `/campagnes/${campaignSummary.id}`,
    );
    expect(screen.getByRole('link', { name: 'Les Brumes du Nord' })).toHaveAttribute(
      'href',
      `/campagnes/${playerCampaign.id}`,
    );
  });

  it('writes the role as text, with a decorative icon, never by the color alone (WCAG 1.4.1)', () => {
    mockedUseCampaignList.mockReturnValue(
      createScreenState({ campaigns: [campaignSummary, playerCampaign] }),
    );

    render(<CampaignListView />);

    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('Ton rôle : MJ');
    expect(cards[1]).toHaveTextContent('Ton rôle : Joueur · Mira');
    for (const card of cards) {
      for (const icon of card.querySelectorAll('svg')) {
        expect(icon).toHaveAttribute('aria-hidden', 'true');
      }
    }
  });

  it('shows the game master, the players and the last update as a machine-readable date', () => {
    mockedUseCampaignList.mockReturnValue(createScreenState({ campaigns: [playerCampaign] }));

    render(<CampaignListView />);

    expect(screen.getByText('MJ : GardienneDesBrumes · 4 joueurs')).toBeInTheDocument();
    const updatedAt = screen.getByRole('article').querySelector('time');
    expect(updatedAt).toHaveAttribute('datetime', '2026-11-03T10:00:00Z');
    expect(updatedAt).toHaveTextContent('2026');
  });

  it('gives a player card its sheet, the game and leaving, each named with its campaign', () => {
    mockedUseCampaignList.mockReturnValue(createScreenState({ campaigns: [playerCampaign] }));

    render(<CampaignListView />);

    const card = screen.getByRole('article');
    expect(
      within(card).getByRole('link', { name: 'Ouvrir ma fiche (Les Brumes du Nord)' }),
    ).toHaveAttribute('href', '/personnages/00000000-0000-4000-8000-000000000021');
    expect(
      within(card).getByRole('link', { name: 'Rejoindre la partie (Les Brumes du Nord)' }),
    ).toHaveAttribute('href', `/campagnes/${playerCampaign.id}/partie`);
    expect(
      within(card).getByRole('link', { name: 'Quitter la campagne… (Les Brumes du Nord)' }),
    ).toHaveAttribute('href', `/campagnes/${playerCampaign.id}/quitter`);
    expect(within(card).queryByRole('link', { name: /Transférer/ })).not.toBeInTheDocument();
    expect(within(card).queryByRole('link', { name: /vue MJ|Préparer/ })).not.toBeInTheDocument();
  });

  it('offers no sheet to a player who has not chosen a character yet', () => {
    const withoutCharacter: CampaignSummary = { ...playerCampaign, myCharacter: null };
    mockedUseCampaignList.mockReturnValue(createScreenState({ campaigns: [withoutCharacter] }));

    render(<CampaignListView />);

    expect(screen.queryByRole('link', { name: /Ouvrir ma fiche/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Rejoindre la partie/ })).toBeInTheDocument();
  });

  it('gives a game master card the game master view, the preparation and the transfer', () => {
    mockedUseCampaignList.mockReturnValue(createScreenState({ campaigns: [campaignSummary] }));

    render(<CampaignListView />);

    const card = screen.getByRole('article');
    expect(
      within(card).getByRole('link', { name: 'Ouvrir la vue MJ (La Mine perdue)' }),
    ).toHaveAttribute('href', `/campagnes/${campaignSummary.id}`);
    expect(within(card).getByRole('link', { name: 'Préparer (La Mine perdue)' })).toHaveAttribute(
      'href',
      `/campagnes/${campaignSummary.id}/preparation`,
    );
    expect(
      within(card).getByRole('link', { name: 'Transférer le rôle de MJ… (La Mine perdue)' }),
    ).toHaveAttribute('href', `/campagnes/${campaignSummary.id}/transferer`);
    expect(within(card).queryByRole('link', { name: /Quitter/ })).not.toBeInTheDocument();
    expect(within(card).queryByRole('link', { name: /Ouvrir ma fiche/ })).not.toBeInTheDocument();
  });

  it('filters by role with toggle buttons', async () => {
    const user = userEvent.setup();
    const state = createScreenState({ campaigns: [campaignSummary] });
    mockedUseCampaignList.mockReturnValue(state);

    render(<CampaignListView />);

    const filters = screen.getByRole('group', { name: 'Filtrer par rôle' });
    expect(within(filters).getByRole('button', { name: 'Toutes' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(filters).getByRole('button', { name: 'Je suis MJ' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    await user.click(within(filters).getByRole('button', { name: 'Je joue' }));
    expect(state.setRoleFilter).toHaveBeenCalledWith('player');
  });

  it('offers "Charger plus" only when the list has a next page', async () => {
    const user = userEvent.setup();
    const state = createScreenState({ campaigns: [campaignSummary], hasMore: true });
    mockedUseCampaignList.mockReturnValue(state);

    const { rerender } = render(<CampaignListView />);
    await user.click(screen.getByRole('button', { name: 'Charger plus' }));
    expect(state.loadMore).toHaveBeenCalledOnce();

    mockedUseCampaignList.mockReturnValue(createScreenState({ campaigns: [campaignSummary] }));
    rerender(<CampaignListView />);
    expect(screen.queryByRole('button', { name: 'Charger plus' })).not.toBeInTheDocument();
  });

  it('moves the focus to the first loaded campaign, so it is not lost with the button', async () => {
    const user = userEvent.setup();
    mockedUseCampaignList.mockReturnValue(
      createScreenState({ campaigns: [campaignSummary], hasMore: true }),
    );

    const { rerender } = render(<CampaignListView />);
    await user.click(screen.getByRole('button', { name: 'Charger plus' }));

    mockedUseCampaignList.mockReturnValue(
      createScreenState({ campaigns: [campaignSummary], hasMore: true, isLoadingMore: true }),
    );
    rerender(<CampaignListView />);
    mockedUseCampaignList.mockReturnValue(
      createScreenState({ campaigns: [campaignSummary, playerCampaign] }),
    );
    rerender(<CampaignListView />);

    expect(screen.getByRole('link', { name: 'Les Brumes du Nord' })).toHaveFocus();
    expect(pageStatus()).toHaveTextContent('2 campagnes chargées');
  });

  it('keeps the loaded campaigns when the next page fails', () => {
    mockedUseCampaignList.mockReturnValue(
      createScreenState({
        campaigns: [campaignSummary],
        hasMore: true,
        loadMoreError: 'Impossible de charger la suite. Veuillez réessayer.',
      }),
    );

    render(<CampaignListView />);

    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de charger la suite.');
    expect(screen.getByRole('link', { name: 'La Mine perdue' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Charger plus' })).toBeInTheDocument();
  });

  it('sends the invitation code typed in the side panel', async () => {
    const user = userEvent.setup();
    const form = createFormState({ invitationCode: '7KQ2M-9XMAT' });
    mockedUseInvitationCodeForm.mockReturnValue(form);
    mockedUseCampaignList.mockReturnValue(createScreenState({ campaigns: [campaignSummary] }));

    render(<CampaignListView />);

    const panel = screen.getByRole('region', { name: 'Rejoindre une campagne' });
    const field = within(panel).getByLabelText(/Code d\'invitation/);
    expect(field).toHaveValue('7KQ2M-9XMAT');
    expect(field).toBeRequired();

    await user.type(field, 'X');
    expect(form.setInvitationCode).toHaveBeenLastCalledWith('7KQ2M-9XMATX');
    await user.click(within(panel).getByRole('button', { name: 'Rejoindre' }));
    expect(form.submit).toHaveBeenCalledOnce();
  });

  it('links "Créer une campagne" to the creation screen, a page change and not an action', () => {
    mockedUseCampaignList.mockReturnValue(createScreenState({ campaigns: [campaignSummary] }));

    render(<CampaignListView />);

    const panel = screen.getByRole('region', { name: 'Passer MJ' });
    expect(within(panel).getByRole('link', { name: 'Créer une campagne' })).toHaveAttribute(
      'href',
      '/campagnes/nouvelle',
    );
  });

  it('focuses the invitation code field when it is in error (WCAG 3.3.1)', () => {
    mockedUseCampaignList.mockReturnValue(createScreenState());
    mockedUseInvitationCodeForm.mockReturnValue(
      createFormState({
        invitationCodeError: "Saisis le code d'invitation.",
        focusRequest: { target: 'invitationCode' },
      }),
    );

    render(<CampaignListView />);

    const field = screen.getByLabelText(/Code d\'invitation/);
    expect(field).toHaveFocus();
    expect(field).toHaveAccessibleDescription("Saisis le code d'invitation.");
  });

  it('has no axe violations, with campaigns and with errors, in both palettes', async () => {
    mockedUseCampaignList.mockReturnValue(
      createScreenState({ campaigns: [campaignSummary, playerCampaign], hasMore: true }),
    );
    const { container, rerender } = render(<CampaignListView />);
    await expectNoAxeViolationsInBothPalettes(container);

    mockedUseCampaignList.mockReturnValue(createScreenState({ error: 'Chargement impossible.' }));
    mockedUseInvitationCodeForm.mockReturnValue(
      createFormState({ invitationCodeError: "Saisis le code d'invitation." }),
    );
    rerender(<CampaignListView />);
    await expectNoAxeViolationsInBothPalettes(container);
  });
});
