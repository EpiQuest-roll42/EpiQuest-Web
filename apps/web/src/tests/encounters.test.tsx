import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createHttpEncounterRepository } from '../models/repositories/httpEncounterRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { createMockEncounterRepository } from '../models/repositories/mockEncounterRepository';
import { createMockTableState, MOCK_TABLE_IDS } from '../models/repositories/mockTableState';
import { campaignPreparationPath, encounterPath } from '../viewModels/campaignPaths';
import { ENCOUNTER_NAME_REQUIRED } from '../viewModels/useEncounterBuilder';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { createTestApiClient, jsonResponse, stubFetch, TEST_API_URL } from './httpFixtures';
import { renderRoute } from './renderRoute';

const GM_CAMPAIGN = MOCK_DEMO_IDS.gameMasterCampaign;
const SEEDED = MOCK_TABLE_IDS.wellEncounter;
const LOAD = { timeout: 5_000 };

async function rejection(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
  }
  throw new Error('The promise was expected to fail with an ApiError.');
}

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

describe('mock encounter repository', () => {
  it('lists the prepared encounters for the GM only', async () => {
    const encounters = createMockEncounterRepository();

    const { items } = await encounters.list(GM_CAMPAIGN);

    expect(items.map(({ name }) => name)).toEqual(['Embuscade au puits']);
    expect(items[0]?.difficulty).toMatchObject({ totalXp: 125, partySize: 2 });
    expect((await rejection(encounters.list(MOCK_DEMO_IDS.playerCampaign))).problem.status).toBe(
      403,
    );
  });

  it('creates an encounter, recalculates its difficulty and removes it', async () => {
    const encounters = createMockEncounterRepository();

    const created = await encounters.create(GM_CAMPAIGN, {
      name: '  Garde du phare ',
      creatures: [{ monsterId: 'mock-clay-sentinel', count: 2, hidden: false }],
      partyLevels: [1],
    });
    expect(created.name).toBe('Garde du phare');
    expect(created.difficulty.totalXp).toBe(400);
    expect(created.difficulty.thresholds.map(({ rating }) => rating)).toEqual([
      'easy',
      'medium',
      'hard',
      'deadly',
    ]);

    const updated = await encounters.update(created.id, {
      creatures: [{ monsterId: 'mock-ash-rat', count: 1, hidden: false }],
    });
    expect(updated.difficulty.totalXp).toBe(10);
    expect(updated.difficulty.rating).toBe('trivial');

    await encounters.remove(created.id);
    expect((await rejection(encounters.get(created.id))).problem.status).toBe(404);
  });

  it('refuses an empty name and planned cells that do not match the count', async () => {
    const encounters = createMockEncounterRepository();

    expect(
      (await rejection(encounters.create(GM_CAMPAIGN, { name: ' ', creatures: [] }))).problem
        .errors?.[0]?.code,
    ).toBe('required');
    expect(
      (
        await rejection(
          encounters.create(GM_CAMPAIGN, {
            name: 'Cases',
            creatures: [
              { monsterId: 'mock-ash-rat', count: 2, hidden: false, cells: [{ col: 0, row: 0 }] },
            ],
          }),
        )
      ).problem.errors?.[0]?.code,
    ).toBe('cells_count_mismatch');
  });

  it('places the creatures on the map, hidden ones included', async () => {
    const state = createMockTableState();
    const encounters = createMockEncounterRepository(state);
    const before = state.tables.get(GM_CAMPAIGN)?.map?.tokens.length ?? 0;

    const { tokens } = await encounters.place(SEEDED, { hitPointMethod: 'average' });

    expect(tokens).toHaveLength(3);
    expect(tokens.filter((token) => token.kind === 'creature' && token.hidden)).toHaveLength(1);
    expect(state.tables.get(GM_CAMPAIGN)?.map?.tokens.length).toBe(before + 3);
    expect((await encounters.get(SEEDED)).placedAt).not.toBeNull();
    expect(
      (
        await rejection(
          encounters.place(SEEDED, { mapId: MOCK_TABLE_IDS.playerMap, hitPointMethod: 'average' }),
        )
      ).problem.status,
    ).toBe(404);
  });

  it('creates through the API', async () => {
    const fetchMock = stubFetch(jsonResponse(201, { id: SEEDED }));
    await createHttpEncounterRepository(createTestApiClient()).create(GM_CAMPAIGN, {
      name: 'Test',
      creatures: [],
    });
    expect(fetchMock.mock.calls[0]?.[0]).toMatchObject({
      url: `${TEST_API_URL}/campaigns/${GM_CAMPAIGN}/encounters`,
      method: 'POST',
    });

    const place = stubFetch(jsonResponse(201, { tokens: [] }));
    await createHttpEncounterRepository(createTestApiClient()).place(SEEDED, {
      hitPointMethod: 'roll',
    });
    expect(place.mock.calls[0]?.[0]).toMatchObject({
      url: `${TEST_API_URL}/encounters/${SEEDED}/place`,
      method: 'POST',
    });
  });
});

describe('encounter pages', { timeout: 20_000 }, () => {
  it('lists the encounters in the preparation', async () => {
    const { router } = renderRoute(`${campaignPreparationPath(GM_CAMPAIGN)}/rencontres`);

    const link = await screen.findByRole('link', { name: 'Embuscade au puits' }, LOAD);
    expect(link).toHaveAttribute('href', encounterPath(GM_CAMPAIGN, SEEDED));
    expect(screen.getByText(/3 créatures · difficulté/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Créer une rencontre' })).toHaveAttribute(
      'href',
      encounterPath(GM_CAMPAIGN, 'nouvelle'),
    );
    router.dispose();
  });

  it('builds a new encounter from the bestiary and saves it', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute(encounterPath(GM_CAMPAIGN, 'nouvelle'));
    await screen.findByRole('heading', { level: 1, name: 'Nouvelle rencontre' }, LOAD);

    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    const name = screen.getByLabelText(/Nom de la rencontre/);
    expect(name).toHaveAccessibleDescription(new RegExp(ENCOUNTER_NAME_REQUIRED));
    await waitFor(() => expect(name).toHaveFocus());

    await user.type(name, 'Meute des brumes');
    const add = await screen.findByRole('button', { name: 'Ajouter Loup des brumes' }, LOAD);
    await user.click(add);
    await user.click(add);
    const creatures = screen.getByRole('list', { name: 'Créatures de la rencontre' });
    expect(within(creatures).getByText('2 Loup des brumes')).toBeInTheDocument();
    await user.click(within(creatures).getByRole('button', { name: 'Retirer un Loup des brumes' }));
    expect(within(creatures).getByText('1 Loup des brumes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Rencontre : Meute des brumes' }, LOAD),
    ).toBeVisible();
    expect(router.state.location.pathname).not.toContain('nouvelle');
    await waitFor(() => expect(pageStatus()).toHaveTextContent(/Rencontre enregistrée/));
    const difficulty = screen.getByRole('region', { name: 'Difficulté' });
    expect(within(difficulty).getAllByText('50 PX', { selector: 'dd' })).toHaveLength(2);
    expect(within(difficulty).getAllByText(/atteint/).length).toBe(4);
    router.dispose();
  });

  it('places a saved encounter on the active map', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute(encounterPath(GM_CAMPAIGN, SEEDED));
    await screen.findByRole('heading', { level: 1, name: 'Rencontre : Embuscade au puits' }, LOAD);

    await user.click(screen.getByRole('button', { name: 'Placer sur une carte' }));
    const dialog = await screen.findByRole('dialog', { name: 'Placer sur une carte' });
    expect(within(dialog).getByLabelText('Carte')).toHaveFocus();
    await user.click(within(dialog).getByRole('radio', { name: 'Jet du serveur' }));
    await user.click(within(dialog).getByRole('button', { name: 'Placer les pions' }));

    await waitFor(() => expect(pageStatus()).toHaveTextContent(/3 pions placés sur/));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    router.dispose();
  });

  it('deletes an encounter after confirmation', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute(encounterPath(GM_CAMPAIGN, SEEDED));
    await screen.findByRole('heading', { level: 1, name: 'Rencontre : Embuscade au puits' }, LOAD);

    await user.click(screen.getByRole('button', { name: 'Supprimer la rencontre' }));
    const dialog = await screen.findByRole('dialog', { name: 'Supprimer la rencontre' });
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    expect(
      await screen.findByText('Aucune rencontre pour le moment.', undefined, LOAD),
    ).toBeVisible();
    await waitFor(() => expect(pageStatus()).toHaveTextContent(/Rencontre supprimée/));
    router.dispose();
  });

  it('has no axe violation, in both palettes', async () => {
    const { router } = renderRoute(encounterPath(GM_CAMPAIGN, SEEDED));
    await screen.findByRole('heading', { level: 1, name: 'Rencontre : Embuscade au puits' }, LOAD);
    await screen.findByRole('button', { name: 'Ajouter Loup des brumes' }, LOAD);

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    router.dispose();
  });
});
