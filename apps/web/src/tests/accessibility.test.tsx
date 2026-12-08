import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createMockSessionRepository } from '../models/repositories/mockSessionRepository';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { renderRoute } from './renderRoute';

const ROUTES = [
  { path: '/connexion', heading: 'Connexion', anonymous: true },
  { path: '/inscription', heading: 'Créer un compte', anonymous: true },
  { path: '/campagnes', heading: 'Mes campagnes', anonymous: false },
  {
    path: '/campagnes/0b6f1c2e-2f7d-4c55-9a0e-6f1d2c3b4a5e',
    heading: 'Campagne',
    anonymous: false,
  },
  { path: '/rejoindre#7KQ2M-9XMAT', heading: 'Rejoindre une campagne', anonymous: false },
  { path: '/profil', heading: 'Profil', anonymous: false },
  { path: '/vue-joueurs', heading: 'Vue joueurs', anonymous: false },
  {
    path: '/vue-joueurs/00000000-0000-4000-8000-000000000011',
    heading: 'Vue joueurs',
    anonymous: false,
  },
  {
    path: '/vue-joueurs/00000000-0000-4000-8000-000000000011#mock-display-session-token',
    heading: 'Vue joueurs',
    anonymous: false,
  },
  { path: '/adresse-inconnue', heading: 'Page introuvable', anonymous: false },
] as const;

const FOCUSABLE = [
  'a[href]',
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

function focusableElements(): HTMLElement[] {
  return [...document.body.querySelectorAll<HTMLElement>(FOCUSABLE)];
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
    const expectedOrder = focusableElements().reverse();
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
