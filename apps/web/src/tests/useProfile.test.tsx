import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CharacterSummary, CharacterSummaryPage } from '../models/api/schema';
import type { Repositories } from '../models/repositories/Repositories';
import {
  CHARACTERS_LOAD_ERROR_MESSAGE,
  CHARACTERS_LOAD_MORE_ERROR_MESSAGE,
  useProfile,
} from '../viewModels/useProfile';
import { TEST_USER } from './fixtures';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { renderViewModel } from './renderViewModel';

type ListCharacters = Repositories['characters']['list'];

const MIRA: CharacterSummary = {
  id: '00000000-0000-4000-8000-000000000021',
  name: 'Mira',
  status: 'active',
  level: 3,
  species: { id: 'high-elf', name: 'Haut-elfe' },
  class: { id: 'ranger', name: 'Rôdeuse' },
  campaign: { id: '00000000-0000-4000-8000-000000000012', name: 'Les Brumes du Nord' },
};

const DRAFT: CharacterSummary = {
  id: '00000000-0000-4000-8000-000000000022',
  name: 'Tobin',
  status: 'draft',
  level: 1,
  species: null,
  class: null,
  campaign: null,
};

function page(items: CharacterSummary[], nextCursor: string | null = null): CharacterSummaryPage {
  return { items, nextCursor };
}

function renderProfile(list: ListCharacters) {
  const listCharacters = vi.fn(list);
  const rendered = renderViewModel(() => useProfile(), {
    repositories: {
      session: { getCurrentUser: async () => TEST_USER },
      characters: { ...createMockCharacterRepository(), list: listCharacters },
    },
  });
  return { ...rendered, listCharacters };
}

describe('useProfile', () => {
  it('gives the user and each character with its species, class, level, campaign and sheet', async () => {
    const { result } = renderProfile(async () => page([MIRA, DRAFT]));
    expect(result.current.isLoadingCharacters).toBe(true);

    await waitFor(() => expect(result.current.isLoadingCharacters).toBe(false));
    expect(result.current.user).toEqual(TEST_USER);
    expect(result.current.characters).toEqual([
      {
        id: MIRA.id,
        name: 'Mira',
        summary: 'Haut-elfe · Rôdeuse · niveau 3',
        campaign: 'Les Brumes du Nord',
        isDraft: false,
        sheetPath: `/personnages/${MIRA.id}`,
      },
      {
        id: DRAFT.id,
        name: 'Tobin',
        summary: 'niveau 1',
        campaign: 'Sans campagne',
        isDraft: true,
        sheetPath: `/personnages/${DRAFT.id}`,
      },
    ]);
    expect(result.current.charactersError).toBeNull();
    expect(result.current.hasMoreCharacters).toBe(false);
  });

  it('shows an error when the characters cannot be loaded, and retries', async () => {
    const list = vi
      .fn<ListCharacters>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(page([MIRA]));
    const { result } = renderProfile(list);

    await waitFor(() => expect(result.current.charactersError).toBe(CHARACTERS_LOAD_ERROR_MESSAGE));

    act(() => result.current.retryCharacters());

    await waitFor(() => expect(result.current.characters).toHaveLength(1));
    expect(result.current.charactersError).toBeNull();
  });

  it('loads the next page with the cursor, and keeps the first one when the next fails', async () => {
    const list = vi
      .fn<ListCharacters>()
      .mockResolvedValueOnce(page([MIRA], 'suite'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(page([DRAFT]));
    const { result, listCharacters } = renderProfile(list);
    await waitFor(() => expect(result.current.hasMoreCharacters).toBe(true));

    act(() => result.current.loadMoreCharacters());
    await waitFor(() =>
      expect(result.current.loadMoreError).toBe(CHARACTERS_LOAD_MORE_ERROR_MESSAGE),
    );
    expect(result.current.characters).toHaveLength(1);

    act(() => result.current.loadMoreCharacters());
    await waitFor(() => expect(result.current.characters).toHaveLength(2));
    expect(listCharacters).toHaveBeenLastCalledWith({ cursor: 'suite' });
    expect(result.current.hasMoreCharacters).toBe(false);
  });
});
