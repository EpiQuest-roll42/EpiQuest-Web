import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createMockCampaignRepository } from '../models/repositories/mockCampaignRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { createMockEncounterRepository } from '../models/repositories/mockEncounterRepository';
import { createMockTableState, MOCK_TABLE_IDS } from '../models/repositories/mockTableState';
import { encounterPath } from '../viewModels/campaignPaths';
import { ADD_TO_ENCOUNTER_NAME_REQUIRED } from '../viewModels/useAddToEncounter';
import { renderRoute } from './renderRoute';

const LOAD = { timeout: 5_000 };

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

async function openWolfSheet(user: ReturnType<typeof userEvent.setup>) {
  const results = await screen.findByRole('list', { name: 'Résultats' }, LOAD);
  await user.click(await within(results).findByRole('button', { name: /Loup des brumes/ }, LOAD));
  await screen.findByRole('heading', { level: 2, name: 'Loup des brumes' }, LOAD);
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Ajouter à une rencontre' }, LOAD));
  const dialog = await screen.findByRole('dialog', { name: 'Ajouter à une rencontre' });
  await user.selectOptions(within(dialog).getByLabelText('Campagne'), 'La Mine perdue');
  return dialog;
}

describe('add a creature to an encounter from the bestiary', { timeout: 20_000 }, () => {
  it('adds one more creature to an existing encounter', async () => {
    const user = userEvent.setup();
    const encounters = createMockEncounterRepository(createMockTableState());
    const { router } = renderRoute('/bestiaire', { encounters });
    await openWolfSheet(user);

    const dialog = await openDialog(user);
    const encounter = within(dialog).getByLabelText('Rencontre');
    await within(dialog).findByRole('option', { name: 'Embuscade au puits' }, LOAD);
    await user.selectOptions(encounter, 'Embuscade au puits');
    expect(within(dialog).queryByLabelText(/Nom de la nouvelle rencontre/)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));

    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent(
        'Loup des brumes ajouté à la rencontre Embuscade au puits.',
      ),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Embuscade au puits' })).toHaveAttribute(
      'href',
      encounterPath(MOCK_DEMO_IDS.gameMasterCampaign, MOCK_TABLE_IDS.wellEncounter),
    );
    const saved = await encounters.get(MOCK_TABLE_IDS.wellEncounter);
    expect(saved.creatures.find(({ monster }) => monster.id === 'mock-mist-wolf')?.count).toBe(3);
    router.dispose();
  });

  it('creates a new encounter, whose name is required', async () => {
    const user = userEvent.setup();
    const encounters = createMockEncounterRepository(createMockTableState());
    const { router } = renderRoute('/bestiaire', { encounters });
    await openWolfSheet(user);

    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
    const name = within(dialog).getByLabelText(/Nom de la nouvelle rencontre/);
    expect(name).toHaveAccessibleDescription(new RegExp(ADD_TO_ENCOUNTER_NAME_REQUIRED));
    await waitFor(() => expect(name).toHaveFocus());

    await user.type(name, 'Meute du col');
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));

    await waitFor(() =>
      expect(pageStatus()).toHaveTextContent('Loup des brumes ajouté à la rencontre Meute du col.'),
    );
    const { items } = await encounters.list(MOCK_DEMO_IDS.gameMasterCampaign);
    expect(items.map(({ name: encounterName }) => encounterName)).toContain('Meute du col');
    router.dispose();
  });

  it('is offered only to game masters', async () => {
    const user = userEvent.setup();
    const campaigns = {
      ...createMockCampaignRepository(),
      list: async () => ({ items: [], nextCursor: null }),
    };
    const { router } = renderRoute('/bestiaire', { campaigns });
    await openWolfSheet(user);

    expect(
      screen.queryByRole('button', { name: 'Ajouter à une rencontre' }),
    ).not.toBeInTheDocument();
    router.dispose();
  });
});
