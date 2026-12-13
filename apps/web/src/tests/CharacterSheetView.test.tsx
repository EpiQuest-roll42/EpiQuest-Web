import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import {
  toCharacterSheetScreen,
  type FullSheet,
  type PartySheet,
} from '../viewModels/characterSheet';
import { useCharacterSheet, type CharacterSheetScreenState } from '../viewModels/useCharacterSheet';
import { CharacterSheetView } from '../views/CharacterSheetView';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';

vi.mock('../viewModels/useCharacterSheet', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../viewModels/useCharacterSheet')>()),
  useCharacterSheet: vi.fn(),
}));

const mockedUseCharacterSheet = vi.mocked(useCharacterSheet);

let MIRA: FullSheet;
let TOBIN: FullSheet;

const ARWEN_FOR_PLAYERS: PartySheet = {
  viewer: 'party',
  id: MOCK_DEMO_IDS.arwen,
  name: 'Arwen',
  summary: 'Sylvain des cimes · Éclaireur · niveau 3',
  owner: 'Lysandre',
  hitPoints: { current: 11, max: 28, temporary: 0, label: '11 PV sur 28' },
  conditions: ['Empoisonné'],
};

beforeAll(async () => {
  const repository = createMockCharacterRepository();
  const [mira, tobin] = await Promise.all([
    repository.get(MOCK_DEMO_IDS.character),
    repository.get(MOCK_DEMO_IDS.soloCharacter),
  ]);
  const miraScreen = toCharacterSheetScreen(mira);
  const tobinScreen = toCharacterSheetScreen(tobin);
  if (miraScreen.viewer === 'party' || tobinScreen.viewer === 'party') {
    throw new Error('Expected full sheets.');
  }
  MIRA = miraScreen;
  TOBIN = tobinScreen;
});

function state(overrides: Partial<CharacterSheetScreenState> = {}): CharacterSheetScreenState {
  return {
    sheet: MIRA,
    isLoading: false,
    error: null,
    retry: vi.fn(),
    creationPath: null,
    levelUpPath: null,
    canRoll: true,
    visibilityOptions: [
      { value: 'public', label: 'Public' },
      { value: 'private', label: 'Privé' },
    ],
    rollVisibility: 'public',
    setRollVisibility: vi.fn(),
    roll: vi.fn(),
    rollingKey: null,
    lastRoll: null,
    rollError: null,
    canRest: true,
    shortRest: vi.fn(async () => true),
    longRest: vi.fn(async () => true),
    isResting: false,
    restError: null,
    restSummary: null,
    adjustHitPoints: vi.fn(async () => true),
    isAdjusting: false,
    adjustError: null,
    ...overrides,
  };
}

function renderView(screenState: CharacterSheetScreenState) {
  mockedUseCharacterSheet.mockReturnValue(screenState);
  return render(<CharacterSheetView />);
}

function region(name: string) {
  return screen.getByRole('region', { name });
}

beforeEach(() => {
  mockedUseCharacterSheet.mockReset();
});

describe('CharacterSheetView', () => {
  it('shows the identity of the character and every part of the sheet', () => {
    renderView(state());

    expect(screen.getByRole('heading', { level: 1, name: 'Mira' })).toBeVisible();
    expect(screen.getByText('Voyageur · Gardien · niveau 3')).toBeVisible();
    expect(screen.getByText('Les Brumes du Nord')).toBeVisible();
    expect(
      screen
        .getAllByRole('region')
        .map(
          (section) =>
            section.getAttribute('aria-labelledby') &&
            within(section).getByRole('heading', { level: 2 }).textContent,
        ),
    ).toEqual([
      'Caractéristiques',
      'Combat',
      'Compétences',
      'Sorts',
      'Capacités',
      'Maîtrises et langues',
      'Inventaire',
      'Notes',
    ]);
  });

  it('writes the hit points, the hit dice, the death saves and the effects in words', () => {
    renderView(state());
    const combat = region('Combat');

    expect(within(combat).getByText('21 PV sur 28')).toBeInTheDocument();
    expect(within(combat).getByText('2 sur 3 (d10)')).toBeVisible();
    expect(within(combat).getByText('0 réussite, 0 échec')).toBeVisible();
    expect(within(combat).getByText('Bénédiction du phare')).toBeVisible();
    expect(within(combat).getByText('8 rounds restants')).toBeVisible();
  });

  it('unfolds the calculation of a computed value', async () => {
    const user = userEvent.setup();
    renderView(state());

    const summary = screen.getByText(/du calcul : Classe d'armure/).closest('summary');
    if (summary === null) throw new Error('No summary.');
    expect(
      screen.getByText("Classe d'armure 18 = Cotte de mailles 16 + Bouclier rond 2"),
    ).not.toBeVisible();

    await user.click(summary);

    expect(
      screen.getByText("Classe d'armure 18 = Cotte de mailles 16 + Bouclier rond 2"),
    ).toBeVisible();
  });

  it('rolls a skill and a saving throw, and says which ones are mastered in words', async () => {
    const user = userEvent.setup();
    const screenState = state();
    renderView(screenState);

    await user.click(
      screen.getByRole('button', { name: 'Athlétisme, FOR, +5, Maîtrise, lancer le test' }),
    );
    await user.click(
      screen.getByRole('button', { name: '+5, sauvegarde de Force, maîtrisée, lancer' }),
    );

    expect(screenState.roll).toHaveBeenNthCalledWith(1, {
      type: 'skill',
      key: 'athletics',
      label: 'Athlétisme',
    });
    expect(screenState.roll).toHaveBeenNthCalledWith(2, { type: 'save', key: 'str' });
    expect(
      screen.getByRole('button', { name: 'Acrobaties, DEX, +1, lancer le test' }),
    ).toBeVisible();
  });

  it('lets the player choose the visibility of the rolls, then shows the last result', async () => {
    const user = userEvent.setup();
    const screenState = state({
      lastRoll: {
        key: 'roll',
        title: 'Athlétisme',
        expression: '1d20+5',
        detail: '[14] + 5',
        total: 19,
        visibility: 'private',
        visibilityLabel: 'jet privé',
        createdAt: '2026-11-03T10:00:00Z',
      },
    });
    renderView(screenState);

    const visibility = screen.getByRole('group', { name: 'Visibilité des jets' });
    expect(within(visibility).getByRole('radio', { name: 'Public' })).toBeChecked();
    await user.click(within(visibility).getByRole('radio', { name: 'Privé' }));

    expect(screenState.setRollVisibility).toHaveBeenCalledWith('private');
    const lastRoll = screen.getByRole('group', { name: 'Dernier jet' });
    expect(lastRoll).toHaveTextContent('Athlétisme');
    expect(lastRoll).toHaveTextContent('1d20+5 =, total 19');
    expect(lastRoll).toHaveTextContent('[14] + 5 · jet privé');
  });

  it('shows the spellcasting of a caster', () => {
    renderView(state({ sheet: TOBIN }));
    const spells = region('Sorts');

    expect(within(spells).getByText('Niveau 1 : 1 sur 2')).toBeVisible();
    expect(within(spells).getByText('Dard de givre')).toBeVisible();
    expect(within(spells).getByText('13')).toBeVisible();
  });

  it('takes a short rest with the chosen hit dice, then closes the popup', async () => {
    const user = userEvent.setup();
    const screenState = state();
    renderView(screenState);

    await user.click(screen.getByRole('button', { name: 'Repos court' }));
    const dialog = screen.getByRole('dialog', { name: 'Repos court' });
    expect(within(dialog).getByRole('combobox', { name: 'Dés de vie à dépenser' })).toHaveFocus();
    await user.selectOptions(within(dialog).getByRole('combobox'), '2');
    await user.click(within(dialog).getByRole('button', { name: 'Prendre un repos court' }));

    expect(screenState.shortRest).toHaveBeenCalledWith(2);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks for a confirmation before a long rest', async () => {
    const user = userEvent.setup();
    const screenState = state();
    renderView(screenState);

    await user.click(screen.getByRole('button', { name: 'Repos long' }));
    await user.click(screen.getByRole('button', { name: 'Prendre un repos long' }));

    expect(screenState.longRest).toHaveBeenCalledTimes(1);
  });

  it('checks the amount of hit points before correcting them', async () => {
    const user = userEvent.setup();
    const screenState = state();
    renderView(screenState);

    await user.click(screen.getByRole('button', { name: 'Corriger les PV' }));
    const dialog = screen.getByRole('dialog', { name: 'Corriger les PV' });
    await user.click(within(dialog).getByRole('button', { name: 'Corriger' }));
    expect(within(dialog).getByText('Saisissez un nombre entier entre 1 et 999.')).toBeVisible();
    expect(screenState.adjustHitPoints).not.toHaveBeenCalled();

    await user.selectOptions(
      within(dialog).getByRole('combobox', { name: 'Type de correction' }),
      'healing',
    );
    await user.type(within(dialog).getByRole('textbox', { name: /Nombre de PV/ }), '5');
    await user.click(within(dialog).getByRole('button', { name: 'Corriger' }));

    expect(screenState.adjustHitPoints).toHaveBeenCalledWith('healing', 5);
  });

  it('keeps the popup open with the error when the server refuses', async () => {
    const user = userEvent.setup();
    renderView(
      state({ adjustHitPoints: vi.fn(async () => false), adjustError: 'Refusé par le serveur.' }),
    );

    await user.click(screen.getByRole('button', { name: 'Corriger les PV' }));
    const dialog = screen.getByRole('dialog', { name: 'Corriger les PV' });
    await user.type(within(dialog).getByRole('textbox', { name: /Nombre de PV/ }), '3');
    await user.click(within(dialog).getByRole('button', { name: 'Corriger' }));

    expect(screen.getByRole('dialog', { name: 'Corriger les PV' })).toBeInTheDocument();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Refusé par le serveur.');
  });

  it('only shows another player the state of the character', () => {
    renderView(state({ sheet: ARWEN_FOR_PLAYERS, canRoll: false, canRest: false }));

    expect(screen.getByRole('heading', { level: 1, name: 'Arwen' })).toBeVisible();
    expect(screen.getByText('11 PV sur 28')).toBeVisible();
    expect(screen.getByText('Empoisonné')).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Compétences' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('offers to resume the creation of a draft', () => {
    renderView(
      state({
        sheet: { ...MIRA, isDraft: true },
        creationPath: '/personnages/abc/creation',
        canRoll: false,
        canRest: false,
      }),
    );

    expect(screen.getByText('Brouillon')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Reprendre la création' })).toHaveAttribute(
      'href',
      '/personnages/abc/creation',
    );
    expect(screen.queryByRole('button', { name: /lancer/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Repos court' })).not.toBeInTheDocument();
  });

  it('shows the loading, then the error with a retry', async () => {
    const user = userEvent.setup();
    const { rerender } = renderView(state({ sheet: null, isLoading: true }));
    expect(screen.getByText('Chargement de la fiche…')).toBeVisible();

    const failed = state({ sheet: null, error: 'Impossible de charger cette fiche. Réessayez.' });
    mockedUseCharacterSheet.mockReturnValue(failed);
    rerender(<CharacterSheetView />);
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de charger cette fiche.');
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(failed.retry).toHaveBeenCalledTimes(1);
  });

  it('has no axe violation for the owner and for another player', async () => {
    const { container, unmount } = renderView(state());
    await expectNoAxeViolationsInBothPalettes(container);
    unmount();

    const party = renderView(state({ sheet: ARWEN_FOR_PLAYERS }));
    await expectNoAxeViolationsInBothPalettes(party.container);
  });
});
