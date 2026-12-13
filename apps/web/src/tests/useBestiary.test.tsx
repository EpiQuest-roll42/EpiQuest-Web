import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useRouteStatusMessage } from '../app/routeStatusHooks';
import type { MonsterSummaryPage } from '../models/api/schema';
import { createMockSrdRepository } from '../models/repositories/mockSrdRepository';
import type { Repositories } from '../models/repositories/Repositories';
import {
  BESTIARY_LOAD_ERROR_MESSAGE,
  BESTIARY_LOAD_MORE_ERROR_MESSAGE,
  MONSTER_LOAD_ERROR_MESSAGE,
  NO_MONSTER_MESSAGE,
  useBestiary,
} from '../viewModels/useBestiary';
import { renderViewModel } from './renderViewModel';

type SrdRepository = Repositories['srd'];

function renderBestiary(overrides: Partial<SrdRepository> = {}) {
  const mock = createMockSrdRepository();
  const srd = {
    ...mock,
    listMonsters: vi.fn<SrdRepository['listMonsters']>(overrides.listMonsters ?? mock.listMonsters),
    getMonster: vi.fn<SrdRepository['getMonster']>(overrides.getMonster ?? mock.getMonster),
    getAttribution: vi.fn<SrdRepository['getAttribution']>(
      overrides.getAttribution ?? mock.getAttribution,
    ),
  };
  const rendered = renderViewModel(
    () => ({ bestiary: useBestiary(), status: useRouteStatusMessage() }),
    { repositories: { srd } },
  );
  return { ...rendered, srd };
}

async function renderLoadedBestiary(overrides?: Partial<SrdRepository>) {
  const rendered = renderBestiary(overrides);
  await waitFor(() => expect(rendered.result.current.bestiary.isLoading).toBe(false));
  return rendered;
}

function names(results: { name: string }[]): string[] {
  return results.map(({ name }) => name);
}

describe('useBestiary', () => {
  it('lists every creature by name with its type, size and challenge rating, without announcing the count on arrival', async () => {
    const { result } = await renderLoadedBestiary();

    expect(result.current.bestiary.results).toHaveLength(9);
    expect(result.current.bestiary.results[1]).toEqual({
      id: 'mock-hill-colossus',
      name: 'Colosse des collines',
      kind: 'Géant · Grande',
      challengeRating: '2',
      xp: 450,
      xpLabel: '450 PX',
      isSelected: false,
    });
    expect(result.current.status).toBe('');
    expect(result.current.bestiary.hasFilters).toBe(false);
  });

  it('waits for the user to stop typing before searching, and trims the name', async () => {
    const { result, srd } = await renderLoadedBestiary();

    act(() => result.current.bestiary.setSearch('  loup '));
    expect(result.current.bestiary.search).toBe('  loup ');
    expect(srd.listMonsters).toHaveBeenCalledTimes(1);

    await waitFor(() =>
      expect(names(result.current.bestiary.results)).toEqual(['Loup des brumes']),
    );
    expect(srd.listMonsters).toHaveBeenLastCalledWith({ q: 'loup' });
    expect(result.current.status).toBe('1 créature trouvée.');
  });

  it('searches at once when the form is submitted', async () => {
    const { result, srd } = await renderLoadedBestiary();

    act(() => result.current.bestiary.setSearch('ver'));
    act(() => result.current.bestiary.applySearch());

    await waitFor(() => expect(srd.listMonsters).toHaveBeenLastCalledWith({ q: 'ver' }));
  });

  it('sends the type, the size and the challenge range to the repository', async () => {
    const { result, srd } = await renderLoadedBestiary();

    act(() => result.current.bestiary.setType('giant'));
    act(() => result.current.bestiary.setSize('large'));
    act(() => result.current.bestiary.setChallenge('2-4'));

    await waitFor(() =>
      expect(srd.listMonsters).toHaveBeenLastCalledWith({
        type: 'giant',
        size: 'large',
        crMin: 2,
        crMax: 4,
      }),
    );
    await waitFor(() =>
      expect(names(result.current.bestiary.results)).toEqual(['Colosse des collines']),
    );
    expect(result.current.bestiary.hasFilters).toBe(true);
  });

  it('announces that nothing matches, then clears every filter', async () => {
    const { result } = await renderLoadedBestiary();

    act(() => result.current.bestiary.setType('dragon'));
    act(() => result.current.bestiary.setSize('tiny'));
    await waitFor(() => expect(result.current.status).toBe(NO_MONSTER_MESSAGE));
    expect(result.current.bestiary.results).toEqual([]);

    act(() => result.current.bestiary.resetFilters());

    await waitFor(() => expect(result.current.bestiary.results).toHaveLength(9));
    expect(result.current.bestiary).toMatchObject({
      search: '',
      type: 'all',
      size: 'all',
      challenge: 'all',
      hasFilters: false,
    });
  });

  it('loads the stat block of the chosen creature and marks it as selected', async () => {
    const { result, srd } = await renderLoadedBestiary();
    expect(result.current.bestiary.sheet).toBeNull();
    expect(srd.getMonster).not.toHaveBeenCalled();

    act(() => result.current.bestiary.select('mock-hill-colossus'));
    expect(result.current.bestiary.isSheetLoading).toBe(true);

    await waitFor(() => expect(result.current.bestiary.sheet?.name).toBe('Colosse des collines'));
    expect(result.current.bestiary.isSheetLoading).toBe(false);
    expect(result.current.bestiary.selectedId).toBe('mock-hill-colossus');
    expect(
      result.current.bestiary.results.filter(({ isSelected }) => isSelected).map(({ id }) => id),
    ).toEqual(['mock-hill-colossus']);
  });

  it('gives the attribution notice of the rules data', async () => {
    const { result } = await renderLoadedBestiary();

    await waitFor(() => expect(result.current.bestiary.attribution).not.toBeNull());
    expect(result.current.bestiary.attribution).toMatchObject({
      license: 'CC-BY-4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/legalcode',
    });
  });

  it('shows an error when the list cannot be loaded, and retries', async () => {
    const mock = createMockSrdRepository();
    const listMonsters = vi
      .fn<SrdRepository['listMonsters']>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementation(mock.listMonsters);
    const { result } = await renderLoadedBestiary({ listMonsters });

    expect(result.current.bestiary.error).toBe(BESTIARY_LOAD_ERROR_MESSAGE);
    expect(result.current.status).toBe('');

    act(() => result.current.bestiary.retry());

    await waitFor(() => expect(result.current.bestiary.results).toHaveLength(9));
    expect(result.current.bestiary.error).toBeNull();
  });

  it('shows an error when the stat block cannot be loaded', async () => {
    const getMonster = vi.fn<SrdRepository['getMonster']>().mockRejectedValue(new Error('offline'));
    const { result } = await renderLoadedBestiary({ getMonster });

    act(() => result.current.bestiary.select('mock-hill-colossus'));

    await waitFor(() =>
      expect(result.current.bestiary.sheetError).toBe(MONSTER_LOAD_ERROR_MESSAGE),
    );
    expect(result.current.bestiary.sheet).toBeNull();
  });

  it('loads the next page on demand, and keeps the first one when the next fails', async () => {
    const mock = createMockSrdRepository();
    const firstPage: MonsterSummaryPage = {
      ...(await mock.listMonsters({ limit: 2 })),
      nextCursor: '2',
    };
    const listMonsters = vi
      .fn<SrdRepository['listMonsters']>()
      .mockResolvedValueOnce(firstPage)
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementation((params) => mock.listMonsters({ ...params, limit: 2 }));
    const { result } = await renderLoadedBestiary({ listMonsters });
    expect(result.current.bestiary.hasMore).toBe(true);
    expect(result.current.status).toBe('');

    act(() => result.current.bestiary.loadMore());
    await waitFor(() =>
      expect(result.current.bestiary.loadMoreError).toBe(BESTIARY_LOAD_MORE_ERROR_MESSAGE),
    );
    expect(result.current.bestiary.results).toHaveLength(2);
    expect(result.current.bestiary.error).toBeNull();

    act(() => result.current.bestiary.loadMore());
    await waitFor(() => expect(result.current.bestiary.results).toHaveLength(4));
    expect(listMonsters).toHaveBeenLastCalledWith({ cursor: '2' });
    expect(result.current.status).toBe('4 premières créatures affichées.');
  });
});
