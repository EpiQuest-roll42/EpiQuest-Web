import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { renderRoute } from './renderRoute';

async function renderBestiary() {
  const rendered = renderRoute('/bestiaire');
  await screen.findByRole('heading', { level: 1, name: 'Bestiaire' });
  await waitFor(() => expect(resultButtons()).toHaveLength(9));
  return { ...rendered, user: userEvent.setup() };
}

function resultsList(): HTMLElement {
  return screen.getByRole('list', { name: 'Résultats' });
}

function resultButtons(): HTMLElement[] {
  const list = screen.queryByRole('list', { name: 'Résultats' });
  return list === null ? [] : within(list).getAllByRole('button');
}

function resultNames(): string[] {
  return resultButtons().map(
    (button) => button.querySelector('span')?.textContent ?? button.textContent ?? '',
  );
}

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

describe('BestiaryView', () => {
  it('is reached from the main navigation and lists the creatures with their type, size and challenge rating', async () => {
    const { router } = await renderBestiary();

    expect(screen.getByRole('link', { name: 'Bestiaire' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('search', { name: 'Rechercher une créature' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Colosse des collines Géant · Grande FP 2' }),
    ).toBeVisible();
    expect(pageStatus()).toBeEmptyDOMElement();
    expect(screen.getByText('Choisissez une créature pour afficher sa fiche.')).toBeVisible();
    router.dispose();
  });

  it('labels the search and the three filters', async () => {
    const { router } = await renderBestiary();

    expect(screen.getByRole('searchbox', { name: 'Nom de la créature' })).toHaveAttribute(
      'maxlength',
      '100',
    );
    for (const name of ['Type', 'Taille', 'Facteur de puissance']) {
      expect(screen.getByRole('combobox', { name })).toHaveValue('all');
    }
    expect(screen.getByRole('option', { name: 'Mort-vivant' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: '17 et plus' })).toBeInTheDocument();
    router.dispose();
  });

  it('filters by name and by type, then clears the search', async () => {
    const { user, router } = await renderBestiary();

    await user.type(screen.getByRole('searchbox', { name: 'Nom de la créature' }), 'des{Enter}');
    await waitFor(() =>
      expect(resultNames()).toEqual([
        'Brigand des marais',
        'Colosse des collines',
        'Loup des brumes',
        'Ondine des rivières',
        'Rat des cendres',
        'Ver des dunes',
      ]),
    );
    await user.selectOptions(screen.getByRole('combobox', { name: 'Type' }), 'Bête');
    await waitFor(() => expect(resultNames()).toEqual(['Loup des brumes', 'Rat des cendres']));
    expect(pageStatus()).toHaveTextContent('2 créatures trouvées.');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Taille' }), 'Gigantesque');
    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent('Aucune créature ne correspond à ces critères.'),
    );
    expect(
      within(screen.getByRole('region', { name: 'Résultats' })).getByText(
        'Aucune créature ne correspond à ces critères.',
      ),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Effacer la recherche' }));
    await waitFor(() => expect(resultButtons()).toHaveLength(9));
    expect(screen.getByRole('searchbox', { name: 'Nom de la créature' })).toHaveValue('');
    router.dispose();
  });

  it('shows the full stat block of the chosen creature and moves the focus to it', async () => {
    const { user, router } = await renderBestiary();
    const colossus = screen.getByRole('button', { name: /^Colosse des collines/ });

    await user.click(colossus);

    const sheet = screen.getByRole('region', { name: 'Fiche de la créature' });
    const title = await within(sheet).findByRole('heading', {
      level: 2,
      name: 'Colosse des collines',
    });
    await waitFor(() => expect(title).toHaveFocus());
    expect(colossus).toHaveAttribute('aria-current', 'true');
    expect(within(sheet).getByText('Géant de taille grande, chaotique mauvais')).toBeVisible();
    expect(within(sheet).getByText('59 (7d10 + 21)')).toBeVisible();
    expect(within(sheet).getByText('19 (+4)')).toBeVisible();
    expect(within(sheet).getByText('2 (450 PX)')).toBeVisible();
    expect(within(sheet).getByRole('heading', { level: 3, name: 'Actions' })).toBeVisible();
    expect(within(sheet).getByText(/\+6 au toucher, portée 9\/36 m/)).toBeVisible();
    router.dispose();
  });

  it('gives the attribution of the rules data with its license', async () => {
    const { router } = await renderBestiary();

    const license = await screen.findByRole('link', { name: 'CC-BY-4.0' });
    expect(license).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by/4.0/legalcode',
    );
    expect(license).toHaveAttribute('rel', 'license noreferrer');
    router.dispose();
  });

  it('has no axe violations with a stat block open, in both palettes', async () => {
    const { user, router } = await renderBestiary();
    await user.click(screen.getByRole('button', { name: /^Dragonnet de givre/ }));
    await screen.findByRole('heading', { level: 2, name: 'Dragonnet de givre' });

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    expect(resultsList()).toHaveAttribute('aria-busy', 'false');
    router.dispose();
  });
});
