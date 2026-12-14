import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../models/repositories/ApiError';
import { createHttpCharacterRepository } from '../models/repositories/httpCharacterRepository';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { characterLevelUpPath, characterSheetPath } from '../viewModels/campaignPaths';
import {
  LEVEL_UP_CHOICES_MISSING,
  LEVEL_UP_MAX_REACHED,
  LEVEL_UP_POINTS_MISSING,
} from '../viewModels/useLevelUp';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { createTestApiClient, jsonResponse, stubFetch, TEST_API_URL } from './httpFixtures';
import { renderRoute } from './renderRoute';

const MIRA = MOCK_DEMO_IDS.character;
const TOBIN = MOCK_DEMO_IDS.soloCharacter;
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

async function renderLevelUp(characterId: string) {
  const rendered = renderRoute(characterLevelUpPath(characterId));
  await screen.findByRole('heading', { level: 1, name: /^Montée de niveau : / }, LOAD);
  return { ...rendered, user: userEvent.setup() };
}

describe('mock character repository, level up', () => {
  it('offers the hit die average, the class features and the ability increase at level 4', async () => {
    const characters = createMockCharacterRepository();

    const options = await characters.getLevelUpOptions(MIRA);

    expect(options).toMatchObject({
      fromLevel: 3,
      toLevel: 4,
      hitPoints: { die: 'd10', average: 6 },
      abilityIncrease: { points: 2, maxPerAbility: 2, cap: 20 },
    });
    const tobin = await characters.getLevelUpOptions(TOBIN);
    expect(tobin.abilityIncrease).toBeNull();
    expect(tobin.groups.map(({ id, choose }) => `${id}:${choose}`)).toEqual([
      'mock-weaver-spells:3',
    ]);
  });

  it('adds the average and the Constitution modifier, and applies the ability increase', async () => {
    const characters = createMockCharacterRepository();
    const before = await characters.get(MIRA);
    if (before.view !== 'owner' || before.hitPoints === null) throw new Error('Owner view.');

    const { character, rolls } = await characters.levelUp(MIRA, {
      hitPointMethod: 'average',
      abilityIncreases: { str: 2 },
    });

    if (character.hitPoints === null) throw new Error('Full view.');
    expect(character.level).toBe(4);
    expect(rolls).toEqual([]);
    const con = before.abilities?.con.modifier ?? 0;
    expect(character.hitPoints.max).toBe(before.hitPoints.max + Math.max(1, 6 + con));
    expect(character.abilities?.str.score).toBe((before.abilities?.str.score ?? 0) + 2);
    expect(character.hitDice?.total).toBe(4);
  });

  it('lets the server roll the hit die', async () => {
    const characters = createMockCharacterRepository();

    const { character, rolls } = await characters.levelUp(TOBIN, {
      hitPointMethod: 'roll',
      choices: [
        {
          groupId: 'mock-weaver-spells',
          optionIds:
            (await characters.getLevelUpOptions(TOBIN)).groups[0]?.options
              .slice(0, 3)
              .map(({ id }) => id) ?? [],
        },
      ],
    });

    expect(character.level).toBe(2);
    expect(rolls).toHaveLength(1);
    expect(rolls[0]?.context?.type).toBe('hitPoints');
  });

  it('refuses a wrong ability increase, a missing choice and another owner', async () => {
    const characters = createMockCharacterRepository();

    expect(
      (await rejection(characters.levelUp(MIRA, { hitPointMethod: 'average' }))).problem.errors?.[0]
        ?.field,
    ).toBe('abilityIncreases');
    expect(
      (
        await rejection(
          characters.levelUp(MIRA, {
            hitPointMethod: 'average',
            abilityIncreases: { str: 1, dex: 1, con: 1 } as never,
          }),
        )
      ).problem.status,
    ).toBe(400);
    expect(
      (
        await rejection(
          characters.levelUp(TOBIN, {
            hitPointMethod: 'average',
            abilityIncreases: { int: 1 },
          }),
        )
      ).problem.errors?.[0]?.field,
    ).toBe('choices');
    expect(
      (await rejection(characters.levelUp(MOCK_DEMO_IDS.arwen, { hitPointMethod: 'average' })))
        .problem.status,
    ).toBe(403);
  });

  it('stops at level 5', async () => {
    const characters = createMockCharacterRepository();
    await characters.levelUp(MIRA, { hitPointMethod: 'average', abilityIncreases: { con: 2 } });

    await characters.levelUp(MIRA, { hitPointMethod: 'average' });

    expect((await characters.get(MIRA)).level).toBe(5);
    expect((await rejection(characters.getLevelUpOptions(MIRA))).problem.errors?.[0]?.code).toBe(
      'level_max_reached',
    );
  });

  it('reads the options and levels up through the API', async () => {
    const options = stubFetch(jsonResponse(200, { fromLevel: 1 }));
    await createHttpCharacterRepository(createTestApiClient()).getLevelUpOptions(TOBIN);
    expect(options.mock.calls[0]?.[0]).toMatchObject({
      url: `${TEST_API_URL}/characters/${TOBIN}/level-up/options`,
      method: 'GET',
    });

    const levelUp = stubFetch(jsonResponse(200, { character: {}, rolls: [] }));
    await createHttpCharacterRepository(createTestApiClient()).levelUp(TOBIN, {
      hitPointMethod: 'roll',
    });
    const request = levelUp.mock.calls[0]?.[0] as Request;
    expect(request).toMatchObject({
      url: `${TEST_API_URL}/characters/${TOBIN}/level-up`,
      method: 'POST',
    });
    await expect(request.json()).resolves.toEqual({ hitPointMethod: 'roll' });
  });
});

describe('level up page', { timeout: 15_000 }, () => {
  it('is linked from the sheet of the owner', async () => {
    const { router } = renderRoute(characterSheetPath(MIRA));

    expect(await screen.findByRole('link', { name: 'Monter de niveau' }, LOAD)).toHaveAttribute(
      'href',
      characterLevelUpPath(MIRA),
    );
    router.dispose();
  });

  it('shows the hit point calculation and asks to spend the ability points', async () => {
    const { user, router } = await renderLevelUp(MIRA);

    expect(screen.getByText(/Niveau 3 → niveau 4/)).toBeVisible();
    expect(screen.getByText(/Moyenne du d10 : 6, Constitution/)).toBeVisible();
    await user.click(screen.getByRole('radio', { name: /Lancer le dé de vie/ }));
    expect(screen.getByText(/Jet du d10 par le serveur/)).toBeVisible();
    expect(screen.getByText('Aucune nouvelle capacité à ce niveau.')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Monter au niveau 4' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(LEVEL_UP_POINTS_MISSING);
    await waitFor(() => expect(alert).toHaveFocus());
    router.dispose();
  });

  it('caps each ability at 2 points and levels up with a summary', async () => {
    const { user, router } = await renderLevelUp(MIRA);
    const table = screen.getByRole('table', { name: /Valeurs avant et après/ });
    const strength = within(table).getByRole('row', { name: /Force/ });
    const before = Number(within(strength).getAllByRole('cell')[0]?.textContent);

    const add = within(strength).getByRole('button', { name: 'Ajouter un point à Force' });
    await user.click(add);
    await user.click(add);
    await user.click(add);

    expect(within(strength).getAllByRole('cell')[2]).toHaveTextContent(String(before + 2));
    expect(screen.getByText(/0 point à répartir sur 2/)).toBeVisible();
    const summary = screen.getByRole('region', { name: /Récapitulatif/ });
    expect(summary).toHaveTextContent(`Force ${before} → ${before + 2}`);
    await user.click(screen.getByRole('button', { name: 'Monter au niveau 4' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Mira' }, LOAD)).toBeVisible();
    expect(router.state.location.pathname).toBe(characterSheetPath(MIRA));
    await waitFor(() => expect(pageStatus()).toHaveTextContent(/Niveau 4 atteint\. PV maximum/));
    router.dispose();
  });

  it('offers the next level after a level up, without the options of the previous one', async () => {
    const { user, router } = await renderLevelUp(MIRA);
    const strength = screen.getByRole('row', { name: /Force/ });
    const add = within(strength).getByRole('button', { name: 'Ajouter un point à Force' });
    await user.click(add);
    await user.click(add);
    await user.click(screen.getByRole('button', { name: 'Monter au niveau 4' }));
    await screen.findByRole('heading', { level: 1, name: 'Mira' }, LOAD);

    await user.click(await screen.findByRole('link', { name: 'Monter de niveau' }, LOAD));

    expect(await screen.findByText(/Niveau 4 → niveau 5/, undefined, LOAD)).toBeVisible();
    expect(screen.queryByText(/Niveau 3 → niveau 4/)).not.toBeInTheDocument();
    router.dispose();
  });

  it('asks for the new spell before leveling up a caster', async () => {
    const { user, router } = await renderLevelUp(TOBIN);
    const group = screen.getByRole('group', { name: /Choix 1 du niveau 2/ });
    expect(group).toHaveAccessibleDescription('1 choix restant sur 3.');

    await user.click(screen.getByRole('button', { name: 'Monter au niveau 2' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(LEVEL_UP_CHOICES_MISSING);

    const free = within(group)
      .getAllByRole('checkbox')
      .find((box) => !(box as HTMLInputElement).checked);
    if (free === undefined) throw new Error('A spell should still be free.');
    await user.click(free);
    await user.click(screen.getByRole('button', { name: 'Monter au niveau 2' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Tobin' }, LOAD)).toBeVisible();
    await waitFor(() => expect(pageStatus()).toHaveTextContent(/Niveau 2 atteint/));
    router.dispose();
  });

  it('explains when the character is at the maximum level', async () => {
    const characters = createMockCharacterRepository();
    await characters.levelUp(MIRA, { hitPointMethod: 'average', abilityIncreases: { con: 2 } });
    await characters.levelUp(MIRA, { hitPointMethod: 'average' });
    const { router } = renderRoute(characterLevelUpPath(MIRA), { characters });

    expect(await screen.findByRole('alert', undefined, LOAD)).toHaveTextContent(
      LEVEL_UP_MAX_REACHED,
    );
    expect(screen.getByRole('link', { name: 'Retour à la fiche' })).toHaveAttribute(
      'href',
      characterSheetPath(MIRA),
    );
    router.dispose();
  });

  it('refuses the character of another player', async () => {
    const { router } = renderRoute(characterLevelUpPath(MOCK_DEMO_IDS.arwen));

    expect(await screen.findByRole('alert', undefined, LOAD)).toHaveTextContent(
      'ne vous appartient pas',
    );
    router.dispose();
  });

  it('has no axe violation, in both palettes', async () => {
    const { router } = await renderLevelUp(MIRA);

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    router.dispose();
  });
});
