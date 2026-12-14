import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';
import { renderRoute } from './renderRoute';

const DRAFT = MOCK_DEMO_IDS.draftCharacter;

const ISOLDE_REMAINING_CHOICES = [
  { groupId: 'background', optionIds: ['mock-traveler'] },
  { groupId: 'mock-traveler-languages', optionIds: ['runic', 'deep'] },
  { groupId: 'mock-weaver-skills', optionIds: ['arcana', 'investigation'] },
  { groupId: 'mock-weaver-weapon', optionIds: ['staff'] },
  { groupId: 'mock-weaver-focus', optionIds: ['focus-stone'] },
  { groupId: 'mock-weaver-pack', optionIds: ['scholar-pack'] },
  { groupId: 'mock-weaver-cantrips', optionIds: ['mock-lumen', 'mock-spark', 'mock-phantom-hand'] },
  { groupId: 'mock-weaver-spells', optionIds: ['mock-frost-dart', 'mock-mist-shield'] },
];

function renderCreation(path: string, characters = createMockCharacterRepository()) {
  const rendered = renderRoute(path, { characters });
  return { ...rendered, characters, user: userEvent.setup() };
}

function creationPath(step?: string, characterId: string = DRAFT) {
  return `/personnages/${characterId}/creation${step === undefined ? '' : `/${step}`}`;
}

function findTitle(name: string) {
  return screen.findByRole('heading', { level: 1, name });
}

function pageStatus(): HTMLElement {
  const status = document.querySelector<HTMLElement>('main > p[role="status"]');
  if (status === null) throw new Error('The status region of the page is missing.');
  return status;
}

describe('CharacterCreationView', () => {
  it('resumes at the first step left to do and tells the state of every step', async () => {
    renderCreation(creationPath());

    await findTitle('Étape 3 sur 8 : Historique');
    const steps = screen.getByRole('navigation', { name: 'Étapes de la création' });

    expect(within(steps).getByRole('link', { name: '1 Espèce, terminée' })).not.toHaveAttribute(
      'aria-current',
    );
    expect(within(steps).getByRole('link', { name: '3 Historique, à faire' })).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(within(steps).getAllByRole('link')).toHaveLength(8);
  });

  it('saves each choice at once and stops at the number of choices allowed', async () => {
    const { user, characters } = renderCreation(creationPath('historique'));
    await findTitle('Étape 3 sur 8 : Historique');

    await user.click(await screen.findByRole('radio', { name: 'Voyageur' }));
    const languages = await screen.findByRole('group', { name: "Choix lié à l'historique" });
    await user.click(within(languages).getByRole('checkbox', { name: 'Runique' }));
    await user.click(within(languages).getByRole('checkbox', { name: 'Profond' }));

    await waitFor(() => expect(within(languages).getByText('2 choix faits.')).toBeVisible());
    expect(within(languages).getByRole('checkbox', { name: 'Sylvestre' })).toBeDisabled();
    expect(await screen.findByRole('heading', { level: 2, name: 'Voyageur' })).toBeVisible();
    await waitFor(async () =>
      expect(await characters.get(DRAFT)).toMatchObject({
        background: { id: 'mock-traveler' },
        creation: { completedSteps: ['species', 'class', 'background'] },
      }),
    );
  });

  it('spends the 27 points of the point buy and saves them when moving to the next step', async () => {
    const { user, characters } = renderCreation(creationPath('caracteristiques'));
    await findTitle('Étape 4 sur 8 : Caractéristiques');

    await user.click(await screen.findByRole('radio', { name: 'Achat de points' }));
    expect(screen.getByText('27 / 27')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Augmenter Force' }));
    await user.click(screen.getByRole('button', { name: 'Augmenter Force' }));
    expect(pageStatus()).toHaveTextContent('Force : 10, 25 points restants sur 27.');
    await user.click(screen.getByRole('button', { name: 'Diminuer Charisme' }));
    expect(pageStatus()).toHaveTextContent('Charisme : 8, minimum 8 en achat de points.');

    const dexterity = screen.getByRole('row', { name: /^Dextérité/ });
    expect(
      within(dexterity)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['8', '+2', '10', '+0']);

    await user.click(screen.getByRole('link', { name: 'Suivant : compétences et maîtrises' }));
    await findTitle('Étape 5 sur 8 : Compétences et maîtrises');
    expect(await characters.get(DRAFT)).toMatchObject({
      abilities: { str: { score: 10 }, dex: { score: 10 }, wis: { score: 9 } },
      creation: { abilityMethod: 'pointBuy' },
    });
  });

  it('swaps the values of the standard array and saves the draft on demand', async () => {
    const { user, characters } = renderCreation(creationPath('caracteristiques'));
    await findTitle('Étape 4 sur 8 : Caractéristiques');

    await user.click(await screen.findByRole('radio', { name: 'Tableau standard' }));
    const dexterity = screen.getByRole('combobox', { name: 'Base de Dextérité' });
    expect(dexterity).toHaveValue('14');
    await user.selectOptions(dexterity, '15');

    expect(screen.getByRole('combobox', { name: 'Base de Force' })).toHaveValue('14');
    expect(pageStatus()).toHaveTextContent('Dextérité : 15 ; Force passe à 14.');
    await user.click(screen.getByRole('button', { name: 'Enregistrer le brouillon' }));
    await waitFor(() => expect(pageStatus()).toHaveTextContent('Brouillon enregistré.'));
    expect(await characters.get(DRAFT)).toMatchObject({
      abilities: { str: { score: 14 }, dex: { score: 17 } },
      creation: { abilityMethod: 'standardArray' },
    });
    expect(screen.getByRole('combobox', { name: 'Base de Dextérité' })).toHaveValue('15');
  });

  it('lets the server roll 4d6 once, then assigns the rolled values', async () => {
    const { user } = renderCreation(creationPath('caracteristiques'));
    await findTitle('Étape 4 sur 8 : Caractéristiques');

    await user.click(await screen.findByRole('radio', { name: 'Jet de 4d6' }));
    await user.click(screen.getByRole('button', { name: 'Tirer les caractéristiques' }));

    const rolls = await screen.findByRole('list', { name: 'Détail du tirage' });
    expect(within(rolls).getAllByRole('listitem')).toHaveLength(6);
    expect(pageStatus()).toHaveTextContent(/^Caractéristiques tirées : /);
    expect(await screen.findByRole('combobox', { name: 'Base de Force' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Tirer les caractéristiques' }),
    ).not.toBeInTheDocument();
  });

  it('lists the cantrips and the spells of the class at the spells step', async () => {
    renderCreation(creationPath('sorts'));
    await findTitle('Étape 7 sur 8 : Sorts');

    const cantrips = await screen.findByRole('group', { name: 'Sorts mineurs' });
    expect(within(cantrips).getByText('3 choix restants sur 3.')).toBeVisible();
    expect(within(cantrips).getByRole('checkbox', { name: /^Lueur, Sort mineur/ })).toBeVisible();
    expect(screen.getByRole('group', { name: 'Sorts de niveau 1' })).toBeVisible();
  });

  it('sends back to the class step before the steps that depend on it', async () => {
    const characters = createMockCharacterRepository();
    const draft = await characters.create({ name: 'Nérys' });
    const { user } = renderCreation(creationPath('sorts', draft.id), characters);
    await findTitle('Étape 7 sur 8 : Sorts');

    expect(
      screen.getByText("Choisissez d'abord une classe : cette étape en dépend."),
    ).toBeVisible();
    await user.click(screen.getByRole('link', { name: 'Aller à l’étape Classe' }));

    await findTitle('Étape 2 sur 8 : Classe');
  });

  it('says that a class without spells has nothing to choose at the spells step', async () => {
    const characters = createMockCharacterRepository();
    const draft = await characters.create({ name: 'Nérys' });
    await characters.updateCreation(draft.id, {
      choices: [{ groupId: 'class', optionIds: ['mock-guardian'] }],
    });
    renderCreation(creationPath('sorts', draft.id), characters);
    await findTitle('Étape 7 sur 8 : Sorts');

    expect(
      await screen.findByText('Sans objet : la classe Gardien ne lance pas de sorts au niveau 1.'),
    ).toBeVisible();
  });

  it('lists what is missing at the summary, with a link to each step', async () => {
    renderCreation(creationPath('resume'));
    await findTitle('Étape 8 sur 8 : Résumé');

    const missing = screen.getByRole('region', { name: 'Points à compléter' });
    expect(within(missing).getAllByRole('listitem')).toHaveLength(5);
    expect(
      within(missing).getByRole('link', { name: 'Aller à l’étape Historique' }),
    ).toHaveAttribute('href', creationPath('historique'));
    expect(screen.queryByRole('button', { name: 'Terminer la création' })).not.toBeInTheDocument();
  });

  it('finalizes a complete character and opens its sheet', async () => {
    const characters = createMockCharacterRepository();
    await characters.updateCreation(DRAFT, {
      abilityMethod: 'standardArray',
      abilityAssignment: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
      choices: ISOLDE_REMAINING_CHOICES,
    });
    const { user } = renderCreation(creationPath('resume'), characters);
    await findTitle('Étape 8 sur 8 : Résumé');

    await user.click(screen.getByRole('button', { name: 'Terminer la création' }));

    await findTitle('Isolde');
    expect(await characters.get(DRAFT)).toMatchObject({ status: 'active' });
  });

  it('refuses to reopen the creation of a finished character', async () => {
    renderCreation(creationPath(undefined, MOCK_DEMO_IDS.character));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ce personnage est déjà terminé.');
    expect(screen.getByRole('heading', { level: 1, name: 'Création de personnage' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Voir la fiche' })).toHaveAttribute(
      'href',
      `/personnages/${MOCK_DEMO_IDS.character}`,
    );
  });

  it('has no axe violations at the abilities step, in both palettes', async () => {
    const { user, router } = renderCreation(creationPath('caracteristiques'));
    await findTitle('Étape 4 sur 8 : Caractéristiques');
    await user.click(await screen.findByRole('radio', { name: 'Achat de points' }));

    await expectNoAxeViolationsInBothPalettes(document.body, { scope: 'page' });
    router.dispose();
  });
});

describe('NewCharacterView', () => {
  it('asks for a name, then opens the first step of the creation', async () => {
    const characters = createMockCharacterRepository();
    const { user } = renderCreation('/personnages/nouveau', characters);
    await findTitle('Nouveau personnage');
    const name = screen.getByRole('textbox', { name: 'Nom du personnage' });

    await user.click(screen.getByRole('button', { name: 'Commencer la création' }));
    expect(name).toHaveFocus();
    expect(name).toHaveAccessibleDescription(/Ce champ est obligatoire\./);

    await user.type(name, '  Nérys ');
    await user.click(screen.getByRole('button', { name: 'Commencer la création' }));

    await findTitle('Étape 1 sur 8 : Espèce');
    const { items } = await characters.list({ status: 'draft' });
    expect(items.map((character) => character.name)).toContain('Nérys');
  });

  it('shows the species details and the choices that come with it', async () => {
    const characters = createMockCharacterRepository();
    const draft = await characters.create({ name: 'Nérys' });
    const { user } = renderCreation(creationPath('espece', draft.id), characters);
    await findTitle('Étape 1 sur 8 : Espèce');

    await user.click(await screen.findByRole('radio', { name: /^Enfant des marées,/ }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Enfant des marées' }),
    ).toBeVisible();
    const bonuses = await screen.findByRole('group', { name: 'Bonus de caractéristiques' });
    expect(within(bonuses).getByText('2 choix restants sur 2.')).toBeVisible();
  });
});
