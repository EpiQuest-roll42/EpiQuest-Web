import { describe, expect, it } from 'vitest';
import type { Monster } from '../models/api/schema';
import { MOCK_MONSTERS } from '../models/repositories/mockMonsters';
import {
  formatChallengeRating,
  formatFormula,
  formatSigned,
  toMonsterSheet,
  type MonsterSheet,
} from '../viewModels/monsterSheet';
import { creatureTypeLabel } from '../viewModels/srdLabels';

function monster(id: string): Monster {
  const found = MOCK_MONSTERS.find((candidate) => candidate.id === id);
  if (found === undefined) throw new Error(`No mock monster ${id}.`);
  return found;
}

function detail(sheet: MonsterSheet, term: string): string | undefined {
  return [...sheet.combat, ...sheet.details].find((entry) => entry.term === term)?.value;
}

function entry(entries: MonsterSheet['actions'], name: string) {
  return entries.find((candidate) => candidate.name === name);
}

describe('toMonsterSheet', () => {
  it('gives the identity, the combat values and the abilities with their modifier', () => {
    const sheet = toMonsterSheet(monster('mock-hill-colossus'));

    expect(sheet.name).toBe('Colosse des collines');
    expect(sheet.identity).toBe('Géant de taille grande, chaotique mauvais');
    expect(sheet.combat).toEqual([
      { term: "Classe d'armure", value: '11 (armure de peaux)' },
      { term: 'Points de vie', value: '59 (7d10 + 21)' },
      { term: 'Vitesse', value: '12 m' },
    ]);
    expect(sheet.abilities.map(({ label, score, modifier }) => [label, score, modifier])).toEqual([
      ['Force', 19, '+4'],
      ['Dextérité', 8, '-1'],
      ['Constitution', 16, '+3'],
      ['Intelligence', 5, '-3'],
      ['Sagesse', 7, '-2'],
      ['Charisme', 7, '-2'],
    ]);
  });

  it('lists the senses, the languages, the challenge rating with its XP and the proficiency bonus', () => {
    const sheet = toMonsterSheet(monster('mock-hill-colossus'));

    expect(sheet.details).toEqual([
      { term: 'Sens', value: 'vision dans le noir 18 m, Perception passive 8' },
      { term: 'Langues', value: 'Commun, Géant' },
      { term: 'Facteur de puissance', value: '2 (450 PX)' },
      { term: 'Bonus de maîtrise', value: '+2' },
    ]);
  });

  it('writes melee and ranged attacks from their structured data', () => {
    const { actions } = toMonsterSheet(monster('mock-hill-colossus'));

    expect(actions).toEqual([
      {
        key: 'club',
        name: 'Gourdin',
        text: [
          "Attaque d'arme au corps à corps : +6 au toucher, allonge 1,5 m, une cible. Touché : 2d8 + 4 dégâts contondants.",
        ],
      },
      {
        key: 'javelin',
        name: 'Javelot',
        text: [
          "Attaque d'arme à distance : +6 au toucher, portée 9/36 m, une cible. Touché : 2d6 + 4 dégâts perforants.",
        ],
      },
    ]);
  });

  it('writes a saving throw in an area, its recharge and every damage of an attack', () => {
    const sheet = toMonsterSheet(monster('mock-frost-wyrmling'));

    expect(entry(sheet.actions, 'Souffle de givre (Recharge 5–6)')?.text).toEqual([
      'Cône de 4,5 m. Jet de sauvegarde de Constitution DD 13. Échec : 5d8 dégâts de froid. Réussite : moitié des dégâts.',
    ]);
    expect(entry(sheet.actions, 'Morsure')?.text[0]).toContain(
      'Touché : 1d10 + 3 dégâts perforants et 1d4 dégâts de froid.',
    );
    expect(detail(sheet, 'Jets de sauvegarde')).toBe('Dextérité +2, Constitution +5');
    expect(detail(sheet, 'Compétences')).toBe('Perception +4, Discrétion +2');
    expect(detail(sheet, 'Immunités aux dégâts')).toBe('froid');
    expect(detail(sheet, 'Vitesse')).toBe('9 m, vol 18 m, nage 9 m');
    expect(detail(sheet, 'Sens')).toBe(
      'vision aveugle 3 m, vision dans le noir 18 m, Perception passive 14',
    );
  });

  it('groups the resistances that only apply to non-magical attacks', () => {
    const sheet = toMonsterSheet(monster('mock-lighthouse-wraith'));

    expect(detail(sheet, 'Résistances')).toBe(
      'acide, feu ; contondant, perforant et tranchant des attaques non magiques',
    );
    expect(detail(sheet, 'Immunités aux états')).toBe(
      'agrippé, paralysé, empoisonné, à terre, entravé',
    );
    expect(detail(sheet, 'Vitesse')).toBe('0 m, vol 12 m (stationnaire)');
    expect(entry(sheet.actions, 'Toucher glacial')?.text[0]).toMatch(
      /^Attaque de sort au corps à corps : \+4 au toucher/,
    );
    expect(sheet.reactions).toEqual([
      {
        key: 'fade',
        name: 'Fondu dans la brume',
        text: ['Déclencheur : Quand une créature le touche.'],
      },
    ]);
  });

  it('puts the multiattack first, with the names of the attacks', () => {
    const { actions } = toMonsterSheet(monster('mock-clay-sentinel'));

    expect(actions[0]).toEqual({
      key: 'multiattack',
      name: 'Attaques multiples',
      text: ['2 attaques par action : 2 × Poing.'],
    });
  });

  it('adds the spellcasting to the traits', () => {
    const sheet = toMonsterSheet(monster('mock-river-sprite'));

    expect(sheet.identity).toBe('Fée de taille petite, neutre');
    expect(sheet.traits.map(({ name }) => name)).toEqual(['Amphibie', 'Incantation']);
    expect(entry(sheet.traits, 'Incantation')?.text).toEqual([
      "Caractéristique d'incantation : Charisme (DD 12, +4 au toucher).",
      'À volonté : Lueur.',
    ]);
    expect(entry(sheet.actions, "Gerbe d'écume")?.text[0]).toMatch(
      /^Ligne de 6 m sur 1,5 m de large\. Jet de sauvegarde de Dextérité DD 12\./,
    );
  });

  it('describes the legendary actions and their cost', () => {
    const sheet = toMonsterSheet(monster('mock-dune-worm'));

    expect(sheet.legendaryActions?.intro).toMatch(/^3 actions légendaires par round/);
    expect(sheet.legendaryActions?.actions).toEqual([
      {
        key: 'tremor',
        name: 'Secousse (coûte 2 actions)',
        text: [
          'Sphère de 6 m de rayon. Jet de sauvegarde de Dextérité DD 15. Échec : état à terre. Réussite : aucun effet.',
        ],
      },
    ]);
    expect(detail(sheet, 'Facteur de puissance')).toMatch(/^7 \(2\s900 PX\)$/u);
    expect(detail(sheet, 'Langues')).toBe('aucune');
  });

  it('shows the subtype and the source of the armor class', () => {
    const sheet = toMonsterSheet(monster('mock-marsh-bandit'));

    expect(sheet.identity).toBe('Humanoïde (toute espèce) de taille moyenne, chaotique neutre');
    expect(detail(sheet, "Classe d'armure")).toBe('12 (armure de cuir)');
    expect(detail(sheet, 'Facteur de puissance')).toBe('1/8 (25 PX)');
  });

  it('leaves an action without structured effect to the game master', () => {
    const base = monster('mock-ash-rat');
    const sheet = toMonsterSheet({
      ...base,
      actions: [
        {
          key: 'odd',
          name: 'Comportement étrange',
          activation: { type: 'action' },
          cost: [],
          range: { type: 'self' },
          targeting: { type: 'self' },
          resolution: { type: 'automatic', effects: [] },
          duration: { type: 'instantaneous', concentration: false },
          automation: 'manual',
        },
      ],
    });

    expect(sheet.actions[0]?.text).toEqual(['Effet à résoudre par le MJ.']);
  });
});

describe('monster sheet formats', () => {
  it('writes the fractional challenge ratings as fractions', () => {
    expect([0, 0.125, 0.25, 0.5, 1, 30].map(formatChallengeRating)).toEqual([
      '0',
      '1/8',
      '1/4',
      '1/2',
      '1',
      '30',
    ]);
  });

  it('signs the bonuses and spaces the formulas', () => {
    expect([formatSigned(0), formatSigned(3), formatSigned(-2)]).toEqual(['+0', '+3', '-2']);
    expect(formatFormula('7d10+21')).toBe('7d10 + 21');
    expect(formatFormula('1d6 - 1')).toBe('1d6 - 1');
  });

  it('keeps the identifier of a creature type it does not know', () => {
    expect(creatureTypeLabel('giant')).toBe('Géant');
    expect(creatureTypeLabel('swarm-of-tiny-beasts')).toBe('swarm-of-tiny-beasts');
  });
});
