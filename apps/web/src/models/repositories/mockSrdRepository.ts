import type {
  Background,
  CharacterClass,
  ClassSummary,
  Condition,
  Item,
  ItemSummary,
  Problem,
  RuleRef,
  RuleRefPage,
  SrdAttribution,
  Species,
  SpeciesSummary,
  Spell,
  SpellSummary,
} from '../api/schema';
import { ApiError } from './ApiError';
import type { SrdRepository } from './SrdRepository';

const SPECIES: Species[] = [
  {
    id: 'mock-human',
    name: 'Voyageur',
    family: 'mock-human',
    size: 'medium',
    speedMeters: 9,
    abilityBonuses: [],
    traits: [],
    languages: [],
    choiceGroups: [],
  },
];

const CLASSES: CharacterClass[] = [
  {
    id: 'mock-guardian',
    name: 'Gardien',
    hitDie: 'd10',
    primaryAbilities: ['str', 'con'],
    savingThrows: ['str', 'con'],
    proficiencies: { armor: [], weapons: [], tools: [] },
    choiceGroups: [],
    spellcasting: null,
    levels: [],
    subclasses: [],
  },
];

const BACKGROUNDS: Background[] = [
  {
    id: 'mock-traveler',
    name: 'Voyageur',
    proficiencies: [],
    choiceGroups: [],
    equipment: [],
    feature: {
      id: 'mock-feature',
      name: 'Sur la route',
      description: ['Contenu fictif réservé aux tests et aux aperçus locaux.'],
      actions: [],
      passive: [],
      automation: 'manual',
    },
    description: ['Historique fictif pour les données simulées.'],
  },
];

const SPELLS: Spell[] = [
  {
    id: 'mock-lumen',
    name: 'Lueur',
    level: 0,
    school: 'evocation',
    components: { verbal: false, somatic: true, material: null },
    ritual: false,
    classes: [{ id: 'mock-guardian', name: 'Gardien' }],
    actions: [],
    automation: 'manual',
    description: ['Sort fictif pour les données simulées.'],
  },
];

const ITEMS: Item[] = [
  {
    category: 'gear',
    id: 'mock-compass',
    name: 'Boussole de cuivre',
    description: ['Objet fictif pour les données simulées.'],
  },
  {
    category: 'magicItem',
    id: 'mock-wayfinder-charm',
    name: 'Charme du chemin',
    description: ['Objet magique fictif pour les données simulées.'],
    rarity: 'common',
    requiresAttunement: false,
    baseItem: null,
    charges: null,
    passive: [],
    actions: [],
    automation: 'manual',
  },
];

const CONDITIONS: Condition[] = [
  {
    id: 'mock-dazed',
    name: 'Étourdi',
    description: ['État fictif pour les données simulées.'],
    passive: [],
    automation: 'manual',
  },
];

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

function clone<T>(value: T): T {
  return structuredClone(value);
}

function createProblem(
  status: number,
  type: string,
  title: string,
  detail: string,
  instance: string,
): Problem {
  return { type, title, status, detail, instance };
}

function paginate<T>(
  values: T[],
  params: { cursor?: string; limit?: number } | undefined,
  instance: string,
): { items: T[]; nextCursor: string | null } {
  const start = params?.cursor === undefined ? 0 : Number(params.cursor);
  const limit = params?.limit ?? 20;
  if (
    !Number.isInteger(start) ||
    start < 0 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new ApiError(
      createProblem(
        400,
        '/problems/validation-error',
        'Bad Request',
        'The cursor or limit is invalid.',
        instance,
      ),
    );
  }
  const items = values.slice(start, start + limit);
  const nextOffset = start + items.length;
  return {
    items: clone(items),
    nextCursor: nextOffset < values.length ? String(nextOffset) : null,
  };
}

function getById<T extends { id: string }>(values: T[], ruleId: string, resource: string): T {
  const value = values.find((item) => item.id === ruleId);
  if (value === undefined) {
    throw new ApiError(
      createProblem(
        404,
        '/problems/not-found',
        'Not Found',
        'The requested SRD entry was not found.',
        `/srd/${resource}/${ruleId}`,
      ),
    );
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
    armorCategories: [],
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

    async getAttribution() {
      return clone(ATTRIBUTION);
    },
  };
}
