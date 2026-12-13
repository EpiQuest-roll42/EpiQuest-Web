import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useRouteStatusMessage } from '../app/routeStatusHooks';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import type { Repositories } from '../models/repositories/Repositories';
import {
  ROLL_ERROR_MESSAGE,
  SHEET_LOAD_ERROR_MESSAGE,
  SHEET_NOT_FOUND_MESSAGE,
  useCharacterSheet,
} from '../viewModels/useCharacterSheet';
import { REST_IN_COMBAT_MESSAGE } from '../viewModels/useCharacterRest';
import { apiError } from './fixtures';
import { renderViewModel } from './renderViewModel';

type CharacterRepository = Repositories['characters'];

function renderSheet(characterId: string, overrides: Partial<CharacterRepository> = {}) {
  const characters = { ...createMockCharacterRepository(), ...overrides };
  const rollCheck = vi.spyOn(characters, 'rollCheck');
  const rendered = renderViewModel(
    () => ({ sheet: useCharacterSheet(), status: useRouteStatusMessage() }),
    {
      path: '/personnages/:characterId',
      initialEntry: `/personnages/${characterId}`,
      repositories: { characters },
    },
  );
  return { ...rendered, characters, rollCheck };
}

async function renderLoadedSheet(characterId: string, overrides?: Partial<CharacterRepository>) {
  const rendered = renderSheet(characterId, overrides);
  await waitFor(() => expect(rendered.result.current.sheet.isLoading).toBe(false));
  return rendered;
}

describe('useCharacterSheet', () => {
  it('loads the sheet of the character in the address', async () => {
    const { result } = await renderLoadedSheet(MOCK_DEMO_IDS.character);

    expect(result.current.sheet.sheet).toMatchObject({ viewer: 'owner', name: 'Mira' });
    expect(result.current.sheet).toMatchObject({
      error: null,
      canRoll: true,
      canRest: true,
      creationPath: null,
      rollVisibility: 'public',
    });
    expect(result.current.sheet.visibilityOptions.map(({ label }) => label)).toEqual([
      'Public',
      'Privé',
    ]);
  });

  it('lets the game master roll hidden checks', async () => {
    const { result } = await renderLoadedSheet(MOCK_DEMO_IDS.arwen);

    expect(result.current.sheet.visibilityOptions.map(({ value }) => value)).toEqual([
      'public',
      'private',
      'hidden',
    ]);
  });

  it('asks the server to roll a skill with the chosen visibility, then shows and announces it', async () => {
    const { result, rollCheck } = await renderLoadedSheet(MOCK_DEMO_IDS.character);

    act(() => result.current.sheet.setRollVisibility('private'));
    act(() => result.current.sheet.roll({ type: 'skill', key: 'athletics', label: 'Athlétisme' }));

    await waitFor(() => expect(result.current.sheet.lastRoll).not.toBeNull());
    expect(rollCheck).toHaveBeenCalledWith(MOCK_DEMO_IDS.character, {
      type: 'skill',
      key: 'athletics',
      visibility: 'private',
    });
    expect(result.current.sheet.lastRoll).toMatchObject({
      title: 'Athlétisme',
      expression: '1d20+5',
      visibilityLabel: 'jet privé',
    });
    expect(result.current.status).toMatch(
      /^Athlétisme : \d+ \(1d20\+5, \[\d+\] \+ 5\), jet privé\.$/,
    );
    expect(result.current.sheet.rollingKey).toBeNull();
  });

  it('names a saving throw after its ability', async () => {
    const { result } = await renderLoadedSheet(MOCK_DEMO_IDS.character);

    act(() => result.current.sheet.roll({ type: 'save', key: 'con' }));

    await waitFor(() =>
      expect(result.current.sheet.lastRoll?.title).toBe('Sauvegarde de Constitution'),
    );
    expect(result.current.sheet.lastRoll?.expression).toBe('1d20+4');
  });

  it('shows an error when the roll fails', async () => {
    const { result } = await renderLoadedSheet(MOCK_DEMO_IDS.character, {
      rollCheck: async () => {
        throw apiError(409);
      },
    });

    act(() => result.current.sheet.roll({ type: 'ability', key: 'str' }));

    await waitFor(() => expect(result.current.sheet.rollError).toBe(ROLL_ERROR_MESSAGE));
  });

  it('takes a short rest with the chosen hit dice and updates the sheet', async () => {
    const { result } = await renderLoadedSheet(MOCK_DEMO_IDS.character);

    let done = false;
    await act(async () => {
      done = await result.current.sheet.shortRest(1);
    });

    expect(done).toBe(true);
    expect(result.current.sheet.sheet).toMatchObject({ hitDice: '1 sur 3 (d10)' });
    expect(result.current.sheet.restSummary).toMatch(
      /^Repos court terminé : \d+ PV récupérés, \d+ PV sur 28\.$/,
    );
    expect(result.current.status).toBe(result.current.sheet.restSummary);
  });

  it('takes a long rest and recovers every hit point', async () => {
    const { result } = await renderLoadedSheet(MOCK_DEMO_IDS.character);

    await act(async () => {
      await result.current.sheet.longRest();
    });

    expect(result.current.sheet.sheet).toMatchObject({
      hitPoints: { current: 28, max: 28 },
    });
    expect(result.current.sheet.restSummary).toBe(
      'Repos long terminé : 7 PV récupérés, 28 PV sur 28.',
    );
  });

  it('refuses a rest during a combat and explains why', async () => {
    const repository = createMockCharacterRepository();
    repository.setCombatLookup(() => true);
    const { result } = await renderLoadedSheet(MOCK_DEMO_IDS.character, {
      takeRest: (characterId, input) => repository.takeRest(characterId, input),
    });

    let done = true;
    await act(async () => {
      done = await result.current.sheet.longRest();
    });

    expect(done).toBe(false);
    expect(result.current.sheet.restError).toBe(REST_IN_COMBAT_MESSAGE);
    expect(result.current.status).toBe(REST_IN_COMBAT_MESSAGE);
  });

  it('corrects the hit points and announces the new value', async () => {
    const { result } = await renderLoadedSheet(MOCK_DEMO_IDS.character);

    await act(async () => {
      await result.current.sheet.adjustHitPoints('damage', 5);
    });

    expect(result.current.sheet.sheet).toMatchObject({ hitPoints: { current: 16 } });
    expect(result.current.status).toBe('PV corrigés : 16 PV sur 28.');
  });

  it('reports a failed correction without closing anything', async () => {
    const { result } = await renderLoadedSheet(MOCK_DEMO_IDS.character, {
      adjustHitPoints: async () => {
        throw apiError(400);
      },
    });

    let done = true;
    await act(async () => {
      done = await result.current.sheet.adjustHitPoints('healing', 5);
    });

    expect(done).toBe(false);
    await waitFor(() => expect(result.current.sheet.adjustError).not.toBeNull());
  });

  it('offers to resume the creation of a draft, without rolls nor rests', async () => {
    const characters = createMockCharacterRepository();
    const draft = await characters.create({ name: 'Ébauche' });
    const { result } = renderViewModel(() => useCharacterSheet(), {
      path: '/personnages/:characterId',
      initialEntry: `/personnages/${draft.id}`,
      repositories: { characters },
    });

    await waitFor(() => expect(result.current.sheet).not.toBeNull());
    expect(result.current).toMatchObject({
      creationPath: `/personnages/${draft.id}/creation`,
      canRoll: false,
      canRest: false,
    });
  });

  it('says when the character does not exist, and when the sheet cannot be loaded', async () => {
    const missing = await renderLoadedSheet('00000000-0000-4000-8000-000000000999');
    expect(missing.result.current.sheet.error).toBe(SHEET_NOT_FOUND_MESSAGE);

    const offline = await renderLoadedSheet(MOCK_DEMO_IDS.character, {
      get: async () => {
        throw new Error('offline');
      },
    });
    expect(offline.result.current.sheet.error).toBe(SHEET_LOAD_ERROR_MESSAGE);
  });
});
