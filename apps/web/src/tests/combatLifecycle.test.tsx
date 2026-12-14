import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createHttpCombatRepository } from '../models/repositories/httpTableRepositories';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import {
  createMockCombatRepository,
  createMockJournalRepository,
} from '../models/repositories/mockTableRepositories';
import { createMockTableState, MOCK_TABLE_IDS } from '../models/repositories/mockTableState';
import { createTestApiClient, jsonResponse, stubFetch, TEST_API_URL } from './httpFixtures';
import { renderRoute } from './renderRoute';

const GM_CAMPAIGN = MOCK_DEMO_IDS.gameMasterCampaign;
const TABLE_PATH = `/campagnes/${GM_CAMPAIGN}`;
const LOAD = { timeout: 5_000 };

async function rejection(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
  }
  throw new Error('The promise was expected to fail with an ApiError.');
}

function combatTable() {
  const state = createMockTableState();
  return {
    combats: createMockCombatRepository(state),
    journal: createMockJournalRepository(state),
  };
}

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

async function renderTable() {
  const rendered = renderRoute(TABLE_PATH);
  await screen.findByRole('heading', { level: 1, name: 'La Mine perdue' }, LOAD);
  await screen.findByRole('list', { name: /Initiative/ }, LOAD);
  return { ...rendered, user: userEvent.setup() };
}

function initiativeSection(): HTMLElement {
  return screen.getByRole('region', { name: /Initiative/ });
}

describe('mock combat repository, combat lifecycle', () => {
  it('refuses a second combat and refuses to end one with a pending action', async () => {
    const { combats } = combatTable();

    expect(
      (await rejection(combats.startCombat(MOCK_TABLE_IDS.gmMap, {}))).problem.errors?.[0]?.code,
    ).toBe('combat_already_active');
    await combats.proposeAction(MOCK_TABLE_IDS.combat, {
      actorCombatantId: null,
      source: { kind: 'manual' },
      targetCombatantIds: [MOCK_TABLE_IDS.gorakCombatant],
    });
    expect(
      (await rejection(combats.endCombat(MOCK_TABLE_IDS.combat))).problem.errors?.[0]?.code,
    ).toBe('pending_actions');
  });

  it('ends the combat, then starts one with the chosen tokens in initiative order', async () => {
    const { combats, journal } = combatTable();

    const ended = await combats.endCombat(MOCK_TABLE_IDS.combat);
    expect(ended).toMatchObject({ status: 'ended', currentTurn: null });

    const started = await combats.startCombat(MOCK_TABLE_IDS.gmMap, {
      tokenIds: [MOCK_TABLE_IDS.arwenToken, MOCK_TABLE_IDS.ambushToken],
    });

    expect(started.status).toBe('active');
    expect(started.round).toBe(1);
    expect(started.combatants.map(({ tokenId }) => tokenId).sort()).toEqual(
      [MOCK_TABLE_IDS.arwenToken, MOCK_TABLE_IDS.ambushToken].sort(),
    );
    const scores = started.combatants.map(({ initiative }) => initiative);
    expect(scores).toEqual([...scores].sort((first, second) => second - first));
    expect(started.currentTurn).toBe(started.combatants[0]?.id);
    expect(
      started.combatants.find(({ tokenId }) => tokenId === MOCK_TABLE_IDS.ambushToken),
    ).toMatchObject({ hidden: true, seenByParty: false });
    const page = await journal.listJournal(GM_CAMPAIGN, { limit: 5 });
    expect(page.items.map(({ type }) => type)).toEqual(
      expect.arrayContaining(['combatStart', 'turnStart', 'combatEnd']),
    );
  });

  it('refuses an empty or foreign list of combatants', async () => {
    const { combats } = combatTable();
    await combats.endCombat(MOCK_TABLE_IDS.combat);

    expect(
      (await rejection(combats.startCombat(MOCK_TABLE_IDS.gmMap, { tokenIds: [] }))).problem.status,
    ).toBe(400);
    expect(
      (
        await rejection(
          combats.startCombat(MOCK_TABLE_IDS.gmMap, { tokenIds: [MOCK_TABLE_IDS.miraToken] }),
        )
      ).problem.errors?.[0],
    ).toMatchObject({ field: 'tokenIds', code: 'invalid_value' });
  });

  it('undoes an applied action, once, and restores the hit points', async () => {
    const { combats } = combatTable();

    const undone = await combats.undoAction(MOCK_TABLE_IDS.combat, MOCK_TABLE_IDS.firstAction);

    expect(undone.status).toBe('undone');
    expect(undone.undoneAt).not.toBeNull();
    const target = undone.targets[0];
    expect(target?.hitPointsBefore.current).toBeGreaterThan(target?.hitPointsAfter.current ?? 0);
    expect(
      (await rejection(combats.undoAction(MOCK_TABLE_IDS.combat, MOCK_TABLE_IDS.firstAction)))
        .problem.errors?.[0]?.code,
    ).toBe('action_not_applied');
  });

  it('undoes the most recent action on a target first', async () => {
    const { combats } = combatTable();
    const later = await combats.proposeAction(MOCK_TABLE_IDS.combat, {
      actorCombatantId: null,
      source: { kind: 'manual' },
      targetCombatantIds: [MOCK_TABLE_IDS.gorakCombatant],
    });
    await combats.applyAction(MOCK_TABLE_IDS.combat, later.id);

    expect(
      (await rejection(combats.undoAction(MOCK_TABLE_IDS.combat, MOCK_TABLE_IDS.firstAction)))
        .problem.errors?.[0]?.code,
    ).toBe('undo_order');
    await combats.undoAction(MOCK_TABLE_IDS.combat, later.id);
    await expect(
      combats.undoAction(MOCK_TABLE_IDS.combat, MOCK_TABLE_IDS.firstAction),
    ).resolves.toMatchObject({ status: 'undone' });
  });
});

describe('combat repository, through the API', () => {
  it('starts, ends and undoes through the API', async () => {
    const combats = () => createHttpCombatRepository(createTestApiClient());
    const combat = { id: MOCK_TABLE_IDS.combat };

    const start = stubFetch(jsonResponse(201, combat));
    await combats().startCombat(MOCK_TABLE_IDS.gmMap, { tokenIds: [MOCK_TABLE_IDS.arwenToken] });
    const startRequest = start.mock.calls[0]?.[0] as Request;
    expect(startRequest).toMatchObject({
      url: `${TEST_API_URL}/maps/${MOCK_TABLE_IDS.gmMap}/combats`,
      method: 'POST',
    });
    await expect(startRequest.json()).resolves.toEqual({ tokenIds: [MOCK_TABLE_IDS.arwenToken] });

    const end = stubFetch(jsonResponse(200, combat));
    await combats().endCombat(MOCK_TABLE_IDS.combat);
    expect(end.mock.calls[0]?.[0]).toMatchObject({
      url: `${TEST_API_URL}/combats/${MOCK_TABLE_IDS.combat}/end`,
      method: 'POST',
    });

    const undo = stubFetch(jsonResponse(200, { id: MOCK_TABLE_IDS.firstAction }));
    await combats().undoAction(MOCK_TABLE_IDS.combat, MOCK_TABLE_IDS.firstAction);
    expect(undo.mock.calls[0]?.[0]).toMatchObject({
      url: `${TEST_API_URL}/combats/${MOCK_TABLE_IDS.combat}/actions/${MOCK_TABLE_IDS.firstAction}/undo`,
      method: 'POST',
    });
  });
});

describe('GM view, combat lifecycle', { timeout: 15_000 }, () => {
  it('ends the combat, then starts a new one with the chosen combatants', async () => {
    const { user, router } = await renderTable();

    await user.click(screen.getByRole('button', { name: 'Terminer le combat' }));

    expect(await within(initiativeSection()).findByText('Aucun combat en cours.')).toBeVisible();
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Combat terminé.'));
    await user.click(screen.getByRole('button', { name: 'Lancer un combat' }));
    const dialog = await screen.findByRole('dialog', { name: 'Lancer un combat' });
    const choices = within(dialog).getAllByRole('checkbox');
    expect(choices.length).toBeGreaterThan(1);
    choices.forEach((choice) => expect(choice).toBeChecked());
    expect(choices[0]).toHaveFocus();
    await user.click(within(dialog).getByRole('checkbox', { name: /Borin/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Lancer le combat' }));

    const list = await screen.findByRole('list', { name: /Initiative/ }, LOAD);
    expect(within(initiativeSection()).getByRole('heading', { level: 2 })).toHaveTextContent(
      'Round 1',
    );
    expect(within(list).getByText('Arwen')).toBeVisible();
    expect(within(list).queryByText('Borin')).not.toBeInTheDocument();
    await waitFor(() => expect(pageStatus()).toHaveTextContent(/Combat lancé : round 1/));
    router.dispose();
  });

  it('asks for at least one combatant', async () => {
    const { user, router } = await renderTable();
    await user.click(screen.getByRole('button', { name: 'Terminer le combat' }));
    await user.click(await screen.findByRole('button', { name: 'Lancer un combat' }, LOAD));
    const dialog = await screen.findByRole('dialog', { name: 'Lancer un combat' });

    for (const choice of within(dialog).getAllByRole('checkbox')) {
      await user.click(choice);
    }
    await user.click(within(dialog).getByRole('button', { name: 'Lancer le combat' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Choisissez au moins un combattant.',
    );
    router.dispose();
  });

  it('does not end the combat while an action is pending', async () => {
    const { user, router } = await renderTable();
    await user.click(screen.getByRole('button', { name: 'Ajouter un effet' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ajouter un effet' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Gorak' }));
    await user.click(within(dialog).getByRole('radio', { name: 'Un effet libre' }));
    await user.type(within(dialog).getByLabelText(/Nom de l'effet/), 'Aveuglé');
    await user.click(within(dialog).getByRole('button', { name: "Appliquer l'effet" }));
    await screen.findByRole('button', { name: 'Appliquer' }, LOAD);

    await user.click(screen.getByRole('button', { name: 'Terminer le combat' }));

    expect(await within(initiativeSection()).findByRole('alert')).toHaveTextContent(
      'Validez ou annulez d’abord les actions en attente',
    );
    expect(screen.getByRole('list', { name: /Initiative/ })).toBeVisible();
    router.dispose();
  });

  it('undoes an applied action from the journal', async () => {
    const { user, router } = await renderTable();
    const journal = screen.getByRole('region', { name: 'Journal de la partie' });
    const gorak = () => within(screen.getByRole('list', { name: /Initiative/ })).getByText('Gorak');
    expect(within(gorak().closest('li') as HTMLElement).getByText('39 PV sur 59')).toBeVisible();

    const undo = await within(journal).findByRole('button', { name: 'Défaire' }, LOAD);
    expect(undo).toHaveAccessibleDescription(/Arc de guerre/);
    await user.click(undo);

    await waitFor(() => expect(pageStatus()).toHaveTextContent(/Action défaite/));
    expect(await within(journal).findByText(/^Action défaite/, undefined, LOAD)).toBeVisible();
    await waitFor(() =>
      expect(within(journal).queryByRole('button', { name: 'Défaire' })).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(
        within(gorak().closest('li') as HTMLElement).queryByText('39 PV sur 59'),
      ).not.toBeInTheDocument(),
    );
    router.dispose();
  });
});
