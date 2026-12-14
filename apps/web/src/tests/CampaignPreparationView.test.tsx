import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { validateRecord, type RecordFieldSpec } from '../viewModels/useCampaignPreparation';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { renderRoute } from './renderRoute';

const PREPARATION_PATH = `/campagnes/${MOCK_DEMO_IDS.gameMasterCampaign}/preparation`;
const LOAD_TIMEOUT = { timeout: 5_000 };

async function renderPreparation(section = '') {
  const rendered = renderRoute(`${PREPARATION_PATH}${section === '' ? '' : `/${section}`}`);
  await screen.findByRole('heading', { level: 1, name: /^Préparation : / }, LOAD_TIMEOUT);
  return { ...rendered, user: userEvent.setup() };
}

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

describe('validateRecord', () => {
  const fields: RecordFieldSpec[] = [
    { key: 'title', label: 'Titre', kind: 'text', required: true, maxLength: 5 },
    { key: 'objectives', label: 'Objectifs', kind: 'textarea', required: false, maxLength: 20000 },
  ];

  it('asks for the required fields and respects the contract lengths', () => {
    expect(validateRecord(fields, { title: '  ' })).toEqual({
      title: 'Renseignez le champ « Titre ».',
    });
    expect(validateRecord(fields, { title: 'Trop long' })).toEqual({
      title: 'Au plus 5 caractères.',
    });
    expect(validateRecord(fields, { title: 'Ok', objectives: 'a\n\nb' })).toEqual({});
  });

  it('limits the objectives to 50 lines of 500 characters', () => {
    const tooMany = Array.from({ length: 51 }, (_, index) => `Objectif ${index}`).join('\n');
    expect(validateRecord(fields, { title: 'Ok', objectives: tooMany })).toHaveProperty(
      'objectives',
    );
    expect(validateRecord(fields, { title: 'Ok', objectives: 'x'.repeat(501) })).toHaveProperty(
      'objectives',
    );
  });
});

describe('CampaignPreparationView', () => {
  it('opens the map section by default, with a menu of the sections', async () => {
    await renderPreparation();

    const nav = screen.getByRole('navigation', { name: 'Sections de la préparation' });
    expect(screen.getByRole('heading', { level: 1, name: 'Préparation : Carte' })).toBeVisible();
    expect(within(nav).getByRole('link', { name: 'Carte' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).queryByRole('link', { name: 'Aperçu' })).not.toBeInTheDocument();
    expect(await within(nav).findByRole('link', { name: 'Notes, 2 éléments' })).toBeVisible();
  });

  it('closes and opens a session from the top bar', async () => {
    const { user } = await renderPreparation();

    expect(await screen.findByText('Séance 3 en cours')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Clore la séance' }));
    await waitFor(() =>
      expect(document.querySelector('main > p[role="status"]')).toHaveTextContent(
        'Séance 3 close.',
      ),
    );
    await user.click(await screen.findByRole('button', { name: 'Ouvrir une séance' }));
    await waitFor(() =>
      expect(document.querySelector('main > p[role="status"]')).toHaveTextContent(
        'Séance 4 ouverte.',
      ),
    );
    expect(await screen.findByText('Séance 4 en cours')).toBeVisible();
  });

  it('moves between the sections without leaving the app', async () => {
    const { user, router } = await renderPreparation();
    const nav = screen.getByRole('navigation', { name: 'Sections de la préparation' });

    await user.click(within(nav).getByRole('link', { name: /^PNJ/ }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Préparation : PNJ' }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe(`${PREPARATION_PATH}/pnj`);
    expect(await screen.findByText('Maître Odran')).toBeVisible();
    expect(screen.getByText('Galerie effondrée')).toBeVisible();
  });

  it('adds a note after checking its title', async () => {
    const { user } = await renderPreparation('notes');
    await screen.findByText('Rumeurs du village', undefined, LOAD_TIMEOUT);

    await user.click(screen.getByRole('button', { name: 'Ajouter une note' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ajouter une note' });
    const title = within(dialog).getByRole('textbox', { name: /^Titre/ });
    expect(title).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(title).toHaveAccessibleDescription('Renseignez le champ « Titre ».');
    expect(title).toHaveFocus();

    await user.type(title, 'Piste du puits');
    await user.type(within(dialog).getByRole('textbox', { name: 'Contenu' }), 'Une corde neuve.');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('Piste du puits')).toBeVisible();
    expect(pageStatus()).toHaveTextContent('Ajout réussi : Piste du puits.');
  });

  it('edits and deletes a location', async () => {
    const { user } = await renderPreparation('lieux');
    const card = (await screen.findByRole('heading', { level: 3, name: 'Galerie effondrée' }))
      .parentElement as HTMLElement;

    await user.click(within(card).getByRole('button', { name: 'Modifier' }));
    const dialog = await screen.findByRole('dialog');
    const name = within(dialog).getByRole('textbox', { name: /^Nom/ });
    await user.clear(name);
    await user.type(name, 'Galerie du nord');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    const renamed = (await screen.findByRole('heading', { level: 3, name: 'Galerie du nord' }))
      .parentElement as HTMLElement;

    await user.click(within(renamed).getByRole('button', { name: 'Supprimer' }));
    const confirm = await screen.findByRole('dialog', {
      name: 'Supprimer le lieu « Galerie du nord »',
    });
    await user.click(within(confirm).getByRole('button', { name: 'Supprimer' }));

    expect(await screen.findByText('Aucun lieu pour le moment.')).toBeVisible();
    expect(pageStatus()).toHaveTextContent('Suppression réussie : Galerie du nord.');
  });

  it('ticks a quest objective', async () => {
    const { user } = await renderPreparation('quetes');
    const objective = await screen.findByRole(
      'checkbox',
      { name: 'Passer la galerie gardée' },
      LOAD_TIMEOUT,
    );
    expect(objective).not.toBeChecked();

    await user.click(objective);

    await waitFor(() => expect(objective).toBeChecked());
    expect(pageStatus()).toHaveTextContent('Objectif atteint : Passer la galerie gardée.');
  });

  it('keeps the GM notes of a document and reveals it on demand', async () => {
    const { user } = await renderPreparation('documents');
    const card = (await screen.findByRole('heading', { level: 3, name: 'Plan de la réserve' }))
      .parentElement as HTMLElement;
    expect(within(card).getByText('Caché aux joueurs')).toBeVisible();

    await user.click(within(card).getByRole('button', { name: 'Révéler aux joueurs' }));

    await waitFor(() => expect(within(card).getByText('Révélé aux joueurs')).toBeVisible());
    expect(pageStatus()).toHaveTextContent('Document révélé : Plan de la réserve.');
  });

  it('shows the active map with its text view', async () => {
    await renderPreparation('carte');

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Carte active : Galerie effondrée' }),
    ).toBeVisible();
    expect(screen.getByText('Vue texte de la carte')).toBeVisible();
  });

  it('sends a player to the player game screen', async () => {
    const { router } = renderRoute(`/campagnes/${MOCK_DEMO_IDS.playerCampaign}/preparation/notes`);

    await screen.findByRole('heading', { level: 1, name: 'Les Brumes du Nord' }, LOAD_TIMEOUT);
    expect(router.state.location.pathname).toBe(
      `/campagnes/${MOCK_DEMO_IDS.playerCampaign}/partie`,
    );
    router.dispose();
  });

  it('has no axe violations, in both palettes', async () => {
    const { router } = await renderPreparation('quetes');
    await screen.findByRole('checkbox', { name: 'Ouvrir la réserve' }, LOAD_TIMEOUT);

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    router.dispose();
  });
});
