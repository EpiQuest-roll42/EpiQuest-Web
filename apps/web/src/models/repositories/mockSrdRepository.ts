import type {
  CharacterClass,
  ClassSummary,
  Item,
  ItemSummary,
  Monster,
  MonsterSummary,
  RuleRef,
  RuleRefPage,
  SrdAttribution,
  Species,
  SpeciesSummary,
  Spell,
  SpellSummary,
} from '../api/schema';
import { clone, mockApiError, paginate } from './mockApi';
import { MOCK_MONSTERS } from './mockMonsters';
import {
  MOCK_BACKGROUNDS,
  MOCK_CLASSES,
  MOCK_CONDITIONS,
  MOCK_ITEMS,
  MOCK_SPECIES,
  MOCK_SPELLS,
} from './mockRulesData';
import type { SrdRepository } from './SrdRepository';

const SPECIES = MOCK_SPECIES;
const CLASSES = MOCK_CLASSES;
const BACKGROUNDS = MOCK_BACKGROUNDS;
const SPELLS = MOCK_SPELLS;
const ITEMS = MOCK_ITEMS;
const CONDITIONS = MOCK_CONDITIONS;

const ARMOR_CATEGORIES: Readonly<Record<string, ClassSummary['armorCategories'][number]>> = {
  'light-armor': 'light',
  'medium-armor': 'medium',
  'heavy-armor': 'heavy',
  shields: 'shield',
};

const ATTRIBUTION: SrdAttribution = {
  text: 'Les données de règles de cet exemple sont fictives et servent uniquement aux mocks.',
  sourceDocument: 'Mock rules dataset',
  sourceUrl: 'https://example.test/mock-rules',
  license: 'CC-BY-4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/legalcode',
  changes: ['Contenu synthétique créé pour les tests locaux.'],
  language: 'fr',
  rulesetVersion: 'mock-ruleset',
  importedAt: '2026-11-30T00:00:00Z',
  dataSource: {
    name: 'Synthetic mock data',
    url: 'https://example.test/mock-data',
    license: 'MIT',
    copyright: 'No third-party content included.',
  },
};

function getById<T extends { id: string }>(
  values: readonly T[],
  ruleId: string,
  resource: string,
): T {
  const value = values.find((item) => item.id === ruleId);
  if (value === undefined) {
    throw mockApiError(404, 'The requested SRD entry was not found.', `/srd/${resource}/${ruleId}`);
  }
  return clone(value);
}

function toSpeciesSummary(species: Species): SpeciesSummary {
  return {
    id: species.id,
    name: species.name,
    family: species.family,
    size: species.size,
    speedMeters: species.speedMeters,
    abilityBonuses: clone(species.abilityBonuses),
  };
}

function toClassSummary(characterClass: CharacterClass): ClassSummary {
  return {
    id: characterClass.id,
    name: characterClass.name,
    hitDie: characterClass.hitDie,
    primaryAbilities: clone(characterClass.primaryAbilities),
    armorCategories: characterClass.proficiencies.armor.flatMap(({ id }) => {
      const category = ARMOR_CATEGORIES[id];
      return category === undefined ? [] : [category];
    }),
  };
}

function toSpellSummary(spell: Spell): SpellSummary {
  return {
    id: spell.id,
    name: spell.name,
    level: spell.level,
    school: spell.school,
    concentration: false,
    ritual: spell.ritual,
    classes: clone(spell.classes),
  };
}

function toItemSummary(item: Item): ItemSummary {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    rarity: item.category === 'magicItem' ? item.rarity : null,
  };
}

function toMonsterSummary(monster: Monster): MonsterSummary {
  return {
    id: monster.id,
    name: monster.name,
    size: monster.size,
    type: monster.type,
    challengeRating: monster.challengeRating,
    xp: monster.xp,
    armorClass: monster.armorClass,
    hitPointsAverage: monster.hitPointsAverage,
  };
}

function compareMonsters(sort: 'name' | 'cr' | undefined) {
  return (left: MonsterSummary, right: MonsterSummary) =>
    (sort === 'cr' ? left.challengeRating - right.challengeRating : 0) ||
    left.name.localeCompare(right.name, 'fr');
}

function toRuleRef(entry: { id: string; name: string }): RuleRef {
  return { id: entry.id, name: entry.name };
}

export function createMockSrdRepository(): SrdRepository {
  return {
    async listSpecies(params) {
      const { items, nextCursor } = paginate(SPECIES.map(toSpeciesSummary), params, '/srd/species');
      return { items, nextCursor };
    },

    async getSpecies(ruleId) {
      return getById(SPECIES, ruleId, 'species');
    },

    async listClasses(params) {
      const { items, nextCursor } = paginate(CLASSES.map(toClassSummary), params, '/srd/classes');
      return { items, nextCursor };
    },

    async getClass(ruleId) {
      return getById(CLASSES, ruleId, 'classes');
    },

    async listBackgrounds(params): Promise<RuleRefPage> {
      const { items, nextCursor } = paginate(
        BACKGROUNDS.map(toRuleRef),
        params,
        '/srd/backgrounds',
      );
      return { items, nextCursor };
    },

    async getBackground(ruleId) {
      return getById(BACKGROUNDS, ruleId, 'backgrounds');
    },

    async listSpells(params) {
      const filtered = SPELLS.map(toSpellSummary).filter((spell) => {
        const query = params?.q?.toLocaleLowerCase();
        return (
          (query === undefined || spell.name.toLocaleLowerCase().includes(query)) &&
          (params?.level === undefined || spell.level === params.level) &&
          (params?.school === undefined || spell.school === params.school) &&
          (params?.classId === undefined ||
            spell.classes.some((characterClass) => characterClass.id === params.classId)) &&
          (params?.concentration === undefined || spell.concentration === params.concentration) &&
          (params?.ritual === undefined || spell.ritual === params.ritual)
        );
      });
      const { items, nextCursor } = paginate(filtered, params, '/srd/spells');
      return { items, nextCursor };
    },

    async getSpell(ruleId) {
      return getById(SPELLS, ruleId, 'spells');
    },

    async listItems(params) {
      const filtered = ITEMS.map(toItemSummary).filter((item) => {
        const query = params?.q?.toLocaleLowerCase();
        return (
          (query === undefined || item.name.toLocaleLowerCase().includes(query)) &&
          (params?.category === undefined || item.category === params.category) &&
          (params?.rarity === undefined || item.rarity === params.rarity)
        );
      });
      const { items, nextCursor } = paginate(filtered, params, '/srd/items');
      return { items, nextCursor };
    },

    async getItem(ruleId) {
      return getById(ITEMS, ruleId, 'items');
    },

    async listConditions(params): Promise<RuleRefPage> {
      const { items, nextCursor } = paginate(CONDITIONS.map(toRuleRef), params, '/srd/conditions');
      return { items, nextCursor };
    },

    async getCondition(ruleId) {
      return getById(CONDITIONS, ruleId, 'conditions');
    },

    async listMonsters(params) {
      const query = params?.q?.toLocaleLowerCase('fr');
      const filtered = MOCK_MONSTERS.map(toMonsterSummary)
        .filter(
          (monster) =>
            (query === undefined || monster.name.toLocaleLowerCase('fr').includes(query)) &&
            (params?.type === undefined || monster.type === params.type) &&
            (params?.size === undefined || monster.size === params.size) &&
            (params?.crMin === undefined || monster.challengeRating >= params.crMin) &&
            (params?.crMax === undefined || monster.challengeRating <= params.crMax),
        )
        .sort(compareMonsters(params?.sort));
      const { items, nextCursor } = paginate(filtered, params, '/srd/monsters');
      return { items, nextCursor };
    },

    async getMonster(ruleId) {
      return getById(MOCK_MONSTERS, ruleId, 'monsters');
    },

    async getAttribution() {
      return clone(ATTRIBUTION);
    },
  };
}
