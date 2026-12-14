import { describe, expect, it } from 'vitest';
import type { CharacterPartyView } from '../models/api/schema';
import { createMockCharacterRepository } from '../models/repositories/mockCharacterRepository';
import { MOCK_DEMO_IDS } from '../models/repositories/mockDemoData';
import {
  formatBreakdown,
  parseHitPointsAmount,
  toCharacterSheetScreen,
  type FullSheet,
} from '../viewModels/characterSheet';

async function fullSheet(characterId: string): Promise<FullSheet> {
  const screen = toCharacterSheetScreen(await createMockCharacterRepository().get(characterId));
  if (screen.viewer === 'party') {
    throw new Error('Expected a full sheet.');
  }
  return screen;
}

describe('toCharacterSheetScreen', () => {
  it('gives the identity, the hit points and the combat values with their calculation', async () => {
    const sheet = await fullSheet(MOCK_DEMO_IDS.character);

    expect(sheet).toMatchObject({
      viewer: 'owner',
      name: 'Mira',
      isDraft: false,
      summary: 'Voyageur · Gardien · niveau 3',
      hitPoints: { current: 21, max: 28, temporary: 0, label: '21 PV sur 28' },
      hitDice: '2 sur 3 (d10)',
      deathSaves: '0 réussite, 0 échec',
    });
    expect(sheet.identity).toEqual([
      { term: 'Historique', value: 'Voyageur' },
      { term: 'Campagne', value: 'Les Brumes du Nord' },
    ]);
    expect(sheet.combat).toEqual([
      {
        key: 'armor-class',
        label: "Classe d'armure",
        value: '18',
        breakdown: "Classe d'armure 18 = Cotte de mailles 16 + Bouclier rond 2",
      },
      {
        key: 'initiative',
        label: 'Initiative',
        value: '+1',
        breakdown: 'Initiative 1 = Dextérité 1',
      },
      { key: 'speed', label: 'Vitesse', value: '9 m', breakdown: null },
      { key: 'proficiency', label: 'Bonus de maîtrise', value: '+2', breakdown: null },
      {
        key: 'passive-perception',
        label: 'Perception passive',
        value: '14',
        breakdown: 'Perception passive 14 = Base 10 + Sagesse 2 + Maîtrise (Perception) 2',
      },
    ]);
  });

  it('shows the owner the visible effects only, with their duration', async () => {
    const sheet = await fullSheet(MOCK_DEMO_IDS.character);

    expect(sheet.effects).toEqual([
      {
        id: '00000000-0000-4000-8700-000000000001',
        name: 'Bénédiction du phare',
        description: '+1 aux jets de sauvegarde.',
        duration: '8 rounds restants',
        hiddenFromPlayers: false,
      },
    ]);
  });

  it('lists the abilities with their save, and the skills with their proficiency', async () => {
    const sheet = await fullSheet(MOCK_DEMO_IDS.character);

    expect(
      sheet.abilities.map(({ abbreviation, score, modifier, save, saveProficient }) => [
        abbreviation,
        score,
        modifier,
        save,
        saveProficient,
      ]),
    ).toEqual([
      ['FOR', 16, '+3', '+5', true],
      ['DEX', 13, '+1', '+1', false],
      ['CON', 15, '+2', '+4', true],
      ['INT', 9, '-1', '-1', false],
      ['SAG', 14, '+2', '+2', false],
      ['CHA', 11, '+0', '+0', false],
    ]);
    expect(sheet.skills.filter(({ proficient }) => proficient)).toEqual([
      { id: 'athletics', name: 'Athlétisme', ability: 'FOR', modifier: '+5', proficient: true },
      { id: 'history', name: 'Histoire', ability: 'INT', modifier: '+1', proficient: true },
      { id: 'perception', name: 'Perception', ability: 'SAG', modifier: '+4', proficient: true },
      { id: 'survival', name: 'Survie', ability: 'SAG', modifier: '+4', proficient: true },
    ]);
  });

  it('gives the features, the proficiencies, the inventory, the money and the notes', async () => {
    const sheet = await fullSheet(MOCK_DEMO_IDS.character);

    expect(
      sheet.features.map(({ name, source, level }) => `${name} (${source}, ${level})`),
    ).toEqual([
      'Polyvalence (Voyageur, 1)',
      'Second souffle (Gardien, 1)',
      'Élan (Gardien, 2)',
      'Serment du rempart (Gardien, 3)',
      'Sur la route (Voyageur, 1)',
    ]);
    expect(sheet.proficiencies).toContainEqual({
      term: 'Langues',
      value: 'Commun, Runique, Sylvestre, Langue des marées',
    });
    expect(sheet.proficiencies).toContainEqual({ term: 'Outils', value: 'Aucune' });
    expect(sheet.inventory.map(({ name, equipped, weight }) => [name, equipped, weight])).toEqual([
      ['Boussole de cuivre', false, '0,5 kg'],
      ['Vêtements de voyage', false, '2 kg'],
      ['Gourde', false, '2,5 kg'],
      ['Sac de piste', false, '27 kg'],
      ['Cotte de mailles', true, '27,5 kg'],
      ['Lame longue', true, '1,5 kg'],
      ['Bouclier rond', true, '3 kg'],
    ]);
    expect(sheet.carry).toBe('64 kg sur 120 kg');
    expect(sheet.currency.map(({ abbreviation, amount }) => `${amount} ${abbreviation}`)).toEqual([
      '12 pc',
      '30 pa',
      '0 pe',
      '18 po',
      '0 pp',
    ]);
    expect(sheet.notes).toBe('À la recherche des anciennes routes des Brumes du Nord.');
    expect(sheet.spellcasting).toBeNull();
  });

  it('gives the spellcasting with the remaining slots', async () => {
    const sheet = await fullSheet(MOCK_DEMO_IDS.soloCharacter);

    expect(sheet.spellcasting).toEqual({
      ability: 'Intelligence',
      saveDc: 13,
      attackBonus: '+5',
      slots: [{ level: 1, label: 'Niveau 1 : 1 sur 2' }],
      spells: ['Lueur', 'Étincelle', 'Main fantôme', 'Dard de givre', 'Bouclier de brume'],
    });
  });

  it('shows the game master the player and never the private notes', async () => {
    const sheet = await fullSheet(MOCK_DEMO_IDS.arwen);

    expect(sheet.viewer).toBe('gm');
    expect(sheet.identity).toContainEqual({ term: 'Joueur', value: 'Lysandre' });
    expect(sheet.notes).toBeNull();
  });

  it('only shows another player the identity, the hit points and the visible conditions', () => {
    const party: CharacterPartyView = {
      view: 'party',
      id: MOCK_DEMO_IDS.arwen,
      name: 'Arwen',
      owner: { id: MOCK_DEMO_IDS.arwenPlayer, username: 'Lysandre' },
      level: 3,
      species: { id: 'mock-sylvan', name: 'Sylvain des cimes' },
      class: { id: 'mock-pathfinder', name: 'Éclaireur' },
      hitPoints: { current: 11, max: 28, temporary: 3 },
      conditions: [{ name: 'Empoisonné', condition: { id: 'poisoned', name: 'Empoisonné' } }],
    };

    expect(toCharacterSheetScreen(party)).toEqual({
      viewer: 'party',
      id: MOCK_DEMO_IDS.arwen,
      name: 'Arwen',
      summary: 'Sylvain des cimes · Éclaireur · niveau 3',
      owner: 'Lysandre',
      hitPoints: {
        current: 11,
        max: 28,
        temporary: 3,
        label: '11 PV sur 28, 3 PV temporaires',
      },
      conditions: ['Empoisonné'],
    });
  });
});

describe('sheet formats', () => {
  it('writes a negative part of a calculation with a minus sign', () => {
    expect(
      formatBreakdown(
        'Initiative',
        {
          value: -1,
          parts: [
            { source: { kind: 'base', ref: 'base' }, value: 0 },
            { source: { kind: 'ability', ref: 'dex' }, value: -1 },
          ],
        },
        (kind, ref) => `${kind}:${ref}`,
      ),
    ).toBe('Initiative -1 = base:base 0 − ability:dex 1');
  });

  it('only accepts a whole number of hit points between 1 and 999', () => {
    expect(['12', ' 7 ', '0', '1000', '2.5', '-3', 'abc', ''].map(parseHitPointsAmount)).toEqual([
      12,
      7,
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});
