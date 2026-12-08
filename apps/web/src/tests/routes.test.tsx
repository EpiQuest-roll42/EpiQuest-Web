import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import {
  MOCK_DEMO_CAMPAIGN_NAMES,
  MOCK_DEMO_IDS,
  MOCK_DEMO_JOINABLE_INVITATION_CODE,
} from '../models/repositories/mockDemoData';
import { createMockAuthRepository, MOCK_LOGIN } from '../models/repositories/mockAuthRepository';
import { createMockDisplaySessionRepository } from '../models/repositories/mockDisplaySessionRepository';
import { createMockPlayerRollRepository } from '../models/repositories/mockPlayerRollRepository';
import { createMockPlayerSceneRepository } from '../models/repositories/mockPlayerSceneRepository';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import {
  createMockUserState,
  createSignedOutMockUserState,
} from '../models/repositories/mockUserState';
import { createThemePreferenceStorage } from '../models/preferences/themePreferenceStorage';
import type { ThemePreference } from '../models/preferences/themePreferenceStorage';
import type { CurrentUser } from '../models/api/schema';
import type { Repositories } from '../models/repositories/Repositories';
import { createMockUserRepository } from '../models/repositories/mockUserRepository';
import { RepositoriesProvider } from '../app/RepositoriesProvider';
import { initializeThemePreference } from '../app/themePreferenceDom';
import { ThemePreferenceStorageProvider } from '../app/ThemePreferenceStorageProvider';
import { campaignPath } from '../viewModels/campaignPaths';
import { currentUserQueryKey } from '../viewModels/useSession';
import { appRoutes } from '../app/routes';

vi.mock('../views/CampaignListView', () => ({
  CampaignListView: () => <h1 tabIndex={-1}>Mes campagnes</h1>,
}));

const authenticatedUser: CurrentUser = {
  id: '00000000-0000-4000-8000-000000000001',
  username: 'RolePlayMaster',
  email: 'roleplaymaster@example.test',
  createdAt: '2026-11-02T18:15:00Z',
};

afterEach(() => {
  window.localStorage.removeItem('lanterne.theme');
  document.documentElement.removeAttribute('data-theme');
});

function createRepositories(
  session = createMockSessionRepository(),
  auth = createMockAuthRepository(),
  users = createMockUserRepository(),
): Repositories {
  return {
    auth,
    campaigns: createMockCampaignRepository(),
    displaySessions: createMockDisplaySessionRepository(),
    playerRolls: createMockPlayerRollRepository(),
    playerScenes: createMockPlayerSceneRepository(),
    users,
    session,
  };
}

function signedOutVisitor(): Pick<Repositories, 'auth' | 'session'> {
  const state = createSignedOutMockUserState();
  return {
    auth: createMockAuthRepository(state),
    session: createMockSessionRepository(undefined, state),
  };
}

function renderRoutes(
  path: string,
  options: {
    session?: Repositories['session'];
    auth?: Repositories['auth'];
    users?: Repositories['users'];
    themePreferenceStorage?: ReturnType<typeof createThemePreferenceStorage>;
    initialThemePreference?: ThemePreference | null;
  } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  const themePreferenceStorage =
    options.themePreferenceStorage ?? createThemePreferenceStorage(() => window.localStorage);
  const initialPreference =
    options.initialThemePreference === undefined
      ? themePreferenceStorage.read()
      : options.initialThemePreference;
  const rendered = render(
    <QueryClientProvider client={queryClient}>
      <ThemePreferenceStorageProvider
        storage={themePreferenceStorage}
        initialPreference={initialPreference}
      >
        <RepositoriesProvider
          repositories={createRepositories(options.session, options.auth, options.users)}
        >
          <RouterProvider router={router} />
        </RepositoriesProvider>
      </ThemePreferenceStorageProvider>
    </QueryClientProvider>,
  );
  return { router, queryClient, unmount: rendered.unmount };
}

describe('appRoutes', () => {
  it.each([
    ['/connexion', 'Connexion', 'anonymous'],
    ['/inscription', 'Créer un compte', 'anonymous'],
    ['/campagnes', 'Mes campagnes', 'authenticated'],
    ['/campagnes/00000000-0000-4000-8000-000000000001', 'Campagne', 'authenticated'],
    ['/rejoindre', 'Rejoindre une campagne', 'authenticated'],
    ['/profil', 'Profil', 'authenticated'],
    ['/vue-joueurs', 'Vue joueurs', 'anonymous'],
    ['/vue-joueurs/00000000-0000-4000-8000-000000000011', 'Vue joueurs', 'anonymous'],
    ['/adresse-inconnue', 'Page introuvable', 'authenticated'],
  ] as const)('renders the appropriate heading at %s', async (path, heading, session) => {
    const router = renderRoutes(path, {
      session: createMockSessionRepository(session === 'anonymous' ? null : undefined),
    }).router;

    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe(`${heading} · Lanterne`));
    expect(screen.getByRole('heading', { name: heading })).toHaveAttribute('tabindex', '-1');
    router.dispose();
  });

  it('renders the not-found page inside the standard layout', async () => {
    const { router } = renderRoutes('/adresse-inconnue');

    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    router.dispose();
  });

  it('marks the current navigation link with aria-current', async () => {
    const { router } = renderRoutes('/campagnes');

    expect(await screen.findByRole('link', { name: 'Mes campagnes' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Rejoindre une campagne' })).not.toHaveAttribute(
      'aria-current',
    );
    router.dispose();
  });

  it('lets the user toggle the palette and exposes the state accessibly', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes('/connexion', {
      session: createMockSessionRepository(null),
    });

    const button = await screen.findByRole('button', { name: 'Palette table de jeu' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement).not.toHaveAttribute('data-theme');

    expect(button.querySelector('svg.lucide-sun')).toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button.querySelector('svg.lucide-moon')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-theme', 'table');
    expect(window.localStorage.getItem('lanterne.theme')).toBe('table');

    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button.querySelector('svg.lucide-sun')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-theme', 'clair');

    router.dispose();
  });

  it('shows the login page without the main navigation, and the palette button in its footer', async () => {
    const { router } = renderRoutes('/connexion', {
      session: createMockSessionRepository(null),
    });

    await screen.findByRole('heading', { name: 'Connexion' });
    expect(
      screen.queryByRole('navigation', { name: 'Navigation principale' }),
    ).not.toBeInTheDocument();
    const footer = screen.getByRole('contentinfo');
    expect(footer).toContainElement(screen.getByRole('button', { name: 'Palette table de jeu' }));
    router.dispose();
  });

  it('keeps the palette chosen on the login page once in the application', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes('/connexion', {
      session: createMockSessionRepository(null),
    });

    await user.click(await screen.findByRole('button', { name: 'Palette table de jeu' }));
    await act(() => router.navigate('/adresse-inconnue'));

    await screen.findByRole('heading', { name: 'Page introuvable' });
    expect(screen.getByRole('button', { name: 'Palette table de jeu' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(document.documentElement).toHaveAttribute('data-theme', 'table');
    router.dispose();
  });

  it('keeps the saved palette when leaving the application for the login page', async () => {
    const storage = createThemePreferenceStorage(() => window.localStorage);
    storage.write('clair');
    const initialPreference = initializeThemePreference(storage, document.documentElement);
    const { router } = renderRoutes('/adresse-inconnue', {
      session: createMockSessionRepository(null),
      themePreferenceStorage: storage,
      initialThemePreference: initialPreference,
    });

    await screen.findByRole('heading', { name: 'Page introuvable' });
    await act(() => router.navigate('/connexion'));

    await screen.findByRole('heading', { name: 'Connexion' });
    expect(document.documentElement).toHaveAttribute('data-theme', 'clair');
    router.dispose();
  });

  it('applies a saved palette before rendering the application', async () => {
    const storage = createThemePreferenceStorage(() => window.localStorage);
    const readPreference = vi.spyOn(storage, 'read');
    storage.write('table');

    const initialPreference = initializeThemePreference(storage, document.documentElement);
    expect(document.documentElement).toHaveAttribute('data-theme', 'table');

    const { router } = renderRoutes('/connexion', {
      session: createMockSessionRepository(null),
      themePreferenceStorage: storage,
      initialThemePreference: initialPreference,
    });

    expect(await screen.findByRole('button', { name: 'Palette table de jeu' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(document.documentElement).toHaveAttribute('data-theme', 'table');
    expect(readPreference).toHaveBeenCalledTimes(1);
    router.dispose();
  });

  it('sends an anonymous visitor from the root path to the login page', async () => {
    const { router } = renderRoutes('/', { session: createMockSessionRepository(null) });

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/connexion'));
    router.dispose();
  });

  it('redirects the root path to the campaign list', async () => {
    const { router } = renderRoutes('/');

    const heading = await screen.findByRole('heading', { name: 'Mes campagnes' });
    expect(heading).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/campagnes'));
    expect(document.activeElement).not.toBe(heading);
    router.dispose();
  });

  it('renders the player display without application navigation and with one main landmark', async () => {
    const storage = createThemePreferenceStorage(() => window.localStorage);
    storage.write('clair');
    initializeThemePreference(storage, document.documentElement);
    expect(document.documentElement).toHaveAttribute('data-theme', 'clair');

    const { router, unmount } = renderRoutes('/vue-joueurs');

    expect(await screen.findByRole('heading', { name: 'Vue joueurs' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-theme', 'table');
    expect(document.documentElement).toHaveAttribute('data-text-scale', 'table');
    expect(screen.getAllByRole('main')).toHaveLength(1);
    router.dispose();
    unmount();
    expect(document.documentElement).not.toHaveAttribute('data-theme');
    expect(document.documentElement).not.toHaveAttribute('data-text-scale');
  });

  it('does not render a protected page while the session is loading', async () => {
    const session = {
      getCurrentUser: () => new Promise<CurrentUser | null>(() => {}),
    };
    const { router } = renderRoutes('/campagnes', { session });

    const status = await screen.findByRole('status');
    await waitFor(() => expect(status).toHaveTextContent('Vérification de la session'));
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(status.closest('main')).toBe(screen.getByRole('main'));
    expect(screen.queryByRole('heading', { name: 'Mes campagnes' })).not.toBeInTheDocument();
    router.dispose();
  });

  it('moves focus to the protected page heading after the session finishes loading', async () => {
    const user = userEvent.setup();
    let resolveSession: ((user: CurrentUser) => void) | undefined;
    const session = {
      getCurrentUser: () =>
        new Promise<CurrentUser>((resolve) => {
          resolveSession = resolve;
        }),
    };
    const { router } = renderRoutes('/adresse-inconnue', { session });

    await screen.findByRole('heading', { name: 'Page introuvable' });
    await user.click(screen.getByRole('link', { name: 'Mes campagnes' }));
    const status = await screen.findByRole('status');
    await waitFor(() => expect(status).toHaveTextContent('Vérification de la session'));
    expect(screen.queryByRole('heading', { name: 'Mes campagnes' })).not.toBeInTheDocument();

    await act(async () => resolveSession?.(authenticatedUser));

    const heading = await screen.findByRole('heading', { name: 'Mes campagnes' });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(status.closest('main')).toBe(screen.getByRole('main'));
    router.dispose();
  });

  it('does not steal focus if the user tabs elsewhere while a protected route loads', async () => {
    const user = userEvent.setup();
    let resolveSession: ((user: CurrentUser) => void) | undefined;
    const session = {
      getCurrentUser: () =>
        new Promise<CurrentUser>((resolve) => {
          resolveSession = resolve;
        }),
    };
    const { router } = renderRoutes('/adresse-inconnue', { session });

    await screen.findByRole('heading', { name: 'Page introuvable' });
    await user.click(screen.getByRole('link', { name: 'Mes campagnes' }));
    await screen.findByRole('status');
    await user.tab();
    const focusedLink = screen.getByRole('link', { name: 'Rejoindre une campagne' });
    expect(document.activeElement).toBe(focusedLink);

    await act(async () => resolveSession?.(authenticatedUser));

    await screen.findByRole('heading', { name: 'Mes campagnes' });
    expect(document.activeElement).toBe(focusedLink);
    router.dispose();
  });

  it('redirects unauthenticated users to login and returns to the requested URL after login', async () => {
    let currentUser: CurrentUser | null = null;
    const session = {
      getCurrentUser: async () => currentUser,
    };
    const { router, queryClient } = renderRoutes('/rejoindre#7KQ2M-9XMAT', { session });

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/connexion');
    expect(router.state.location.state).toEqual({ returnTo: '/rejoindre#7KQ2M-9XMAT' });

    currentUser = authenticatedUser;
    await act(async () => {
      queryClient.setQueryData(currentUserQueryKey, authenticatedUser);
    });

    expect(await screen.findByLabelText(/Code d\'invitation/)).toHaveValue('7KQ2M-9XMAT');
    expect(router.state.location.pathname).toBe('/rejoindre');
    expect(router.state.location.hash).toBe('#7KQ2M-9XMAT');
    router.dispose();
  });

  it('signs in with the keyboard only and returns to the requested page', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes('/rejoindre#7KQ2M-9XMAT', {
      ...signedOutVisitor(),
    });
    await screen.findByRole('heading', { name: 'Connexion' });

    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText(/Adresse e-mail/));
    await user.keyboard(MOCK_LOGIN.email);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText(/Mot de passe/));
    await user.keyboard(`${MOCK_LOGIN.password}{Enter}`);

    expect(await screen.findByLabelText(/Code d\'invitation/)).toHaveValue('7KQ2M-9XMAT');
    expect(router.state.location.pathname).toBe('/rejoindre');
    router.dispose();
  });

  it('starts again from the code step with the new code when only the fragment changes', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes('/rejoindre#7KQ2M-9XMAT');
    await user.click(await screen.findByRole('button', { name: 'Vérifier' }));
    await screen.findByRole('heading', { level: 2, name: MOCK_DEMO_CAMPAIGN_NAMES.gameMaster });

    await act(async () => {
      await router.navigate(`/rejoindre#${MOCK_DEMO_JOINABLE_INVITATION_CODE}`);
    });

    expect(await screen.findByLabelText(/Code d\'invitation/)).toHaveValue(
      MOCK_DEMO_JOINABLE_INVITATION_CODE,
    );
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    router.dispose();
  });

  it('joins a campaign from an invitation link with the keyboard only, after its preview', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes(`/rejoindre#${MOCK_DEMO_JOINABLE_INVITATION_CODE}`);
    const code = await screen.findByLabelText(/Code d\'invitation/);
    expect(code).toHaveValue(MOCK_DEMO_JOINABLE_INVITATION_CODE);

    for (let presses = 0; presses < 10 && document.activeElement !== code; presses += 1) {
      await user.tab();
    }
    expect(document.activeElement).toBe(code);
    await user.keyboard('{Enter}');

    const previewTitle = await screen.findByRole('heading', {
      level: 2,
      name: MOCK_DEMO_CAMPAIGN_NAMES.joinable,
    });
    await waitFor(() => expect(document.activeElement).toBe(previewTitle));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Rejoindre' }));
    await user.keyboard('{Enter}');

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(campaignPath(MOCK_DEMO_IDS.joinableCampaign)),
    );
    router.dispose();
  });

  it('changes the username with the keyboard only, announces it and shows it at once', async () => {
    const user = userEvent.setup();
    const state = createMockUserState();
    const { router } = renderRoutes('/profil', {
      session: createMockSessionRepository(undefined, state),
      users: createMockUserRepository(state),
    });
    const field = await screen.findByRole('textbox', { name: /Pseudo/ });

    for (let presses = 0; presses < 15 && document.activeElement !== field; presses += 1) {
      await user.tab();
    }
    expect(document.activeElement).toBe(field);
    await user.keyboard('{Backspace>30/}NouveauPseudo{Enter}');

    expect(await screen.findByText('Pseudo enregistré.')).toHaveAttribute('role', 'status');
    expect(screen.getAllByRole('definition')[0]).toHaveTextContent('NouveauPseudo');
    expect(field).toHaveValue('NouveauPseudo');
    router.dispose();
  });

  it('puts the focus on the first empty field, whose error is then read', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes('/connexion', {
      ...signedOutVisitor(),
    });
    await screen.findByRole('heading', { name: 'Connexion' });

    await user.click(screen.getByRole('button', { name: 'Se connecter' }));

    const email = screen.getByLabelText(/Adresse e-mail/);
    expect(email).toHaveFocus();
    expect(email).toHaveAccessibleDescription('Ce champ est obligatoire.');
    router.dispose();
  });

  it('announces wrong credentials without saying which field is wrong', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes('/connexion', {
      ...signedOutVisitor(),
    });
    await screen.findByRole('heading', { name: 'Connexion' });

    await user.type(screen.getByLabelText(/Adresse e-mail/), MOCK_LOGIN.email);
    await user.type(screen.getByLabelText(/Mot de passe/), 'mauvais-mot-de-passe{Enter}');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Adresse e-mail ou mot de passe incorrect.');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.getByLabelText(/Adresse e-mail/)).not.toHaveAttribute('aria-invalid');
    expect(screen.getByLabelText(/Mot de passe/)).not.toHaveAttribute('aria-invalid');
    expect(router.state.location.pathname).toBe('/connexion');
    router.dispose();
  });

  it('creates an account with the keyboard only, then arrives on the campaign list', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes('/inscription', signedOutVisitor());
    await screen.findByRole('heading', { name: 'Créer un compte' });

    await user.tab();
    expect(screen.getByLabelText(/^Pseudo/)).toHaveFocus();
    await user.keyboard('NouvelleRecrue');
    await user.tab();
    await user.keyboard('recrue@example.test');
    await user.tab();
    expect(screen.getByLabelText(/^Mot de passe/)).toHaveFocus();
    await user.keyboard('Lanterne-2026!');
    await user.tab();
    expect(screen.getByLabelText(/^Confirmer le mot de passe/)).toHaveFocus();
    await user.keyboard('Lanterne-2026!{Enter}');

    expect(await screen.findByRole('heading', { name: 'Mes campagnes' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/campagnes');
    router.dispose();
  });

  it('announces a taken pseudo under its field, whatever its case, with the focus on it', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes('/inscription', signedOutVisitor());
    await screen.findByRole('heading', { name: 'Créer un compte' });

    await user.type(screen.getByLabelText(/^Pseudo/), 'rolePLAYmaster');
    await user.type(screen.getByLabelText(/^Adresse e-mail/), 'recrue@example.test');
    await user.type(screen.getByLabelText(/^Mot de passe/), 'Lanterne-2026!');
    await user.type(screen.getByLabelText(/^Confirmer le mot de passe/), 'Lanterne-2026!{Enter}');

    const pseudo = screen.getByLabelText(/^Pseudo/);
    await waitFor(() => expect(pseudo).toHaveFocus());
    expect(pseudo).toHaveAccessibleDescription(/Ce pseudo est déjà utilisé\./);
    expect(router.state.location.pathname).toBe('/inscription');
    router.dispose();
  });

  it('does not move focus on first load and focuses the new heading after keyboard navigation', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes('/campagnes');
    const campaignsHeading = await screen.findByRole('heading', { name: 'Mes campagnes' });

    expect(document.activeElement).not.toBe(campaignsHeading);
    const expectedOrder = [
      screen.getByRole('link', { name: 'Aller au contenu' }),
      screen.getByRole('link', { name: 'Lanterne' }),
      screen.getByRole('link', { name: 'Mes campagnes' }),
      screen.getByRole('link', { name: 'Rejoindre une campagne' }),
    ];
    for (const element of expectedOrder) {
      await user.tab();
      expect(document.activeElement).toBe(element);
    }
    await user.keyboard('{Enter}');

    const joinHeading = await screen.findByRole('heading', { name: 'Rejoindre une campagne' });
    await waitFor(() => expect(document.activeElement).toBe(joinHeading));
    router.dispose();
  });

  it('places the skip link first in keyboard order and moves focus to main', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes('/campagnes');
    await screen.findByRole('heading', { name: 'Mes campagnes' });

    await user.tab();
    const skipLink = screen.getByRole('link', { name: 'Aller au contenu' });
    expect(document.activeElement).toBe(skipLink);

    await user.click(skipLink);
    expect(document.activeElement).toBe(screen.getByRole('main'));
    router.dispose();
  });

  it('removes the player display token from the browser address after loading', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/vue-joueurs#secret-token'] });

    render(
      <QueryClientProvider client={queryClient}>
        <ThemePreferenceStorageProvider
          storage={createThemePreferenceStorage(() => window.localStorage)}
          initialPreference={null}
        >
          <RepositoriesProvider
            repositories={createRepositories(createMockSessionRepository(null))}
          >
            <RouterProvider router={router} />
          </RepositoriesProvider>
        </ThemePreferenceStorageProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'Vue joueurs' })).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.hash).toBe(''));
    expect(screen.queryByText('secret-token')).not.toBeInTheDocument();
    router.dispose();
  });

  it('rejects a backslash-based external return URL', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(currentUserQueryKey, authenticatedUser);
    const router = createMemoryRouter(appRoutes, {
      initialEntries: [{ pathname: '/connexion', state: { returnTo: '/\\evil.example' } }],
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ThemePreferenceStorageProvider
          storage={createThemePreferenceStorage(() => window.localStorage)}
          initialPreference={null}
        >
          <RepositoriesProvider repositories={createRepositories()}>
            <RouterProvider router={router} />
          </RepositoriesProvider>
        </ThemePreferenceStorageProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'Mes campagnes' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/campagnes');
    router.dispose();
  });

  it('reports the missing player display token', async () => {
    const { router } = renderRoutes('/vue-joueurs');

    expect(
      await screen.findByText(/Ouvrez la vue depuis l\'écran du maître du jeu/),
    ).toBeInTheDocument();
    router.dispose();
  });

  it('has no axe violations in the standard layout', async () => {
    const { router } = renderRoutes('/campagnes');
    await screen.findByRole('heading', { name: 'Mes campagnes' });

    const accessibility = await axe(document.body);
    expect(accessibility.violations).toEqual([]);
    router.dispose();
  });
});
