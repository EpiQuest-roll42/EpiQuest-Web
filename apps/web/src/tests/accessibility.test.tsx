import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import { MOCK_TABLE_IDS } from '../models/repositories/mockTableState';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { renderRoute } from './renderRoute';

const ROUTES = [
  { path: '/connexion', heading: 'Connexion', anonymous: true },
  { path: '/inscription', heading: 'Créer un compte', anonymous: true },
  { path: '/a-propos', heading: 'À propos de Lanterne', anonymous: false },
  { path: '/campagnes', heading: 'Mes campagnes', anonymous: false },
  {
    path: '/campagnes/0b6f1c2e-2f7d-4c55-9a0e-6f1d2c3b4a5e',
    heading: 'Campagne',
    anonymous: false,
  },
  {
    path: '/campagnes/00000000-0000-4000-8000-000000000011',
    heading: 'La Mine perdue',
    anonymous: false,
  },
  {
    path: '/campagnes/00000000-0000-4000-8000-000000000011/preparation',
    heading: 'Préparation : Carte',
    anonymous: false,
  },
  {
    path: '/campagnes/00000000-0000-4000-8000-000000000011/preparation/documents',
    heading: 'Préparation : Documents',
    anonymous: false,
  },
  {
    path: '/campagnes/00000000-0000-4000-8000-000000000011/preparation/carte',
    heading: 'Préparation : Carte',
    anonymous: false,
  },
  {
    path: `/campagnes/00000000-0000-4000-8000-000000000011/preparation/cartes/${MOCK_TABLE_IDS.gmMap}`,
    heading: 'Carte : Galerie effondrée',
    anonymous: false,
  },
  {
    path: '/campagnes/00000000-0000-4000-8000-000000000012/partie',
    heading: 'Les Brumes du Nord',
    anonymous: false,
  },
  { path: '/campagnes/nouvelle', heading: 'Créer une campagne', anonymous: false },
  {
    path: '/campagnes/00000000-0000-4000-8000-000000000012/quitter',
    heading: 'Quitter cette campagne ?',
    anonymous: false,
  },
  {
    path: '/campagnes/00000000-0000-4000-8000-000000000012/personnage',
    heading: 'Choisir mon personnage',
    anonymous: false,
  },
  {
    path: '/campagnes/00000000-0000-4000-8000-000000000011/preparation/reglages',
    heading: 'Préparation : Réglages',
    anonymous: false,
  },
  { path: '/rejoindre#7KQ2M-9XMAT', heading: 'Rejoindre une campagne', anonymous: false },
  { path: '/profil', heading: 'Profil de RolePlayMaster', anonymous: false },
  { path: '/parametres', heading: 'Paramètres', anonymous: false },
  { path: '/bestiaire', heading: 'Bestiaire', anonymous: false },
  {
    path: '/personnages/00000000-0000-4000-8000-000000000021',
    heading: 'Mira',
    anonymous: false,
  },
  { path: '/personnages/nouveau', heading: 'Nouveau personnage', anonymous: false },
  {
    path: '/personnages/00000000-0000-4000-8200-000000000003/creation/historique',
    heading: 'Étape 3 sur 8 : Historique',
    anonymous: false,
  },
  {
    path: '/personnages/00000000-0000-4000-8200-000000000003/creation/resume',
    heading: 'Étape 8 sur 8 : Résumé',
    anonymous: false,
  },
  { path: '/vue-joueurs', heading: 'Écran de table', anonymous: false },
  {
    path: '/vue-joueurs/00000000-0000-4000-8000-000000000011',
    heading: 'Écran de table',
    anonymous: false,
  },
  {
    path: '/vue-joueurs/00000000-0000-4000-8000-000000000011#mock-display-session-token',
    heading: 'Écran de table',
    anonymous: false,
  },
  { path: '/adresse-inconnue', heading: 'Page introuvable', anonymous: false },
] as const;

const FOCUSABLE = [
  'a[href]',
  'summary',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

async function showPage(path: string, heading: string, anonymous: boolean) {
  const rendered = renderRoute(path, {
    session: anonymous ? createMockSessionRepository(null) : undefined,
  });
  await screen.findByRole('heading', { level: 1, name: heading });
  await waitFor(() => expect(screen.queryByText(/chargement/i)).not.toBeInTheDocument());
  return rendered;
}

type TabDirection = 'forward' | 'backward';

function isTabStop(
  element: HTMLElement,
  all: readonly HTMLElement[],
  direction: TabDirection,
): boolean {
  if (!(element instanceof HTMLInputElement) || element.type !== 'radio' || element.name === '') {
    return true;
  }
  const group = all.filter(
    (other): other is HTMLInputElement =>
      other instanceof HTMLInputElement && other.type === 'radio' && other.name === element.name,
  );
  const entry = direction === 'forward' ? group[0] : group.at(-1);
  return (group.find(({ checked }) => checked) ?? entry) === element;
}

function focusableElements(direction: TabDirection = 'forward'): HTMLElement[] {
  const all = [...document.body.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => element.closest('[hidden]') === null,
  );
  return all.filter((element) => isTabStop(element, all, direction));
}

function moveFocusOutOfThePage() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

describe.each(ROUTES)('accessibility of $path', ({ path, heading, anonymous }) => {
  it('has no axe violations, landmarks included, in both palettes', async () => {
    const { router } = await showPage(path, heading, anonymous);

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    router.dispose();
  });

  it('follows the order of the page with Tab, and lets the focus leave it (WCAG 2.4.3, 2.1.2)', async () => {
    const user = userEvent.setup();
    const { router } = await showPage(path, heading, anonymous);
    const expectedOrder = focusableElements();
    moveFocusOutOfThePage();

    for (const element of expectedOrder) {
      await user.tab();
      expect(document.activeElement).toBe(element);
    }
    await user.tab();

    expect([document.body, expectedOrder[0]]).toContain(document.activeElement);
    router.dispose();
  });

  it('follows the reverse order with Shift+Tab', async () => {
    const user = userEvent.setup();
    const { router } = await showPage(path, heading, anonymous);
    const expectedOrder = focusableElements('backward').reverse();
    moveFocusOutOfThePage();

    for (const element of expectedOrder) {
      await user.tab({ shift: true });
      expect(document.activeElement).toBe(element);
    }
    router.dispose();
  });

  it('never forces the tab order with a positive tabindex', async () => {
    const { router } = await showPage(path, heading, anonymous);

    const positive = [...document.body.querySelectorAll('[tabindex]')].filter(
      (element) => Number(element.getAttribute('tabindex')) > 0,
    );

    expect(positive).toEqual([]);
    router.dispose();
  });
});
