import type {
  AbilityCode,
  Background,
  CharacterClass,
  ClassLevel,
  Condition,
  Feature,
  Item,
  ItemQuantity,
  RuleRef,
  Species,
  Spell,
} from '../api/schema';

export interface MockSkill {
  id: string;
  name: string;
  ability: AbilityCode;
}

export const MOCK_SKILLS: readonly MockSkill[] = [
  { id: 'acrobatics', name: 'Acrobaties', ability: 'dex' },
  { id: 'animal-handling', name: 'Dressage', ability: 'wis' },
  { id: 'arcana', name: 'Arcanes', ability: 'int' },
  { id: 'athletics', name: 'Athlétisme', ability: 'str' },
  { id: 'deception', name: 'Tromperie', ability: 'cha' },
  { id: 'history', name: 'Histoire', ability: 'int' },
  { id: 'insight', name: 'Perspicacité', ability: 'wis' },
  { id: 'intimidation', name: 'Intimidation', ability: 'cha' },
  { id: 'investigation', name: 'Investigation', ability: 'int' },
  { id: 'medicine', name: 'Médecine', ability: 'wis' },
  { id: 'nature', name: 'Nature', ability: 'int' },
  { id: 'perception', name: 'Perception', ability: 'wis' },
  { id: 'performance', name: 'Représentation', ability: 'cha' },
  { id: 'persuasion', name: 'Persuasion', ability: 'cha' },
  { id: 'religion', name: 'Religion', ability: 'int' },
  { id: 'sleight-of-hand', name: 'Escamotage', ability: 'dex' },
  { id: 'stealth', name: 'Discrétion', ability: 'dex' },
  { id: 'survival', name: 'Survie', ability: 'wis' },
];

const LANGUAGES = {
  common: { id: 'common', name: 'Commun' },
  runic: { id: 'runic', name: 'Runique' },
  sylvan: { id: 'sylvan', name: 'Sylvestre' },
  tidal: { id: 'tidal', name: 'Langue des marées' },
  deep: { id: 'deep', name: 'Profond' },
} satisfies Record<string, RuleRef>;

const PROFICIENCIES = {
  lightArmor: { id: 'light-armor', name: 'Armures légères' },
  mediumArmor: { id: 'medium-armor', name: 'Armures intermédiaires' },
  heavyArmor: { id: 'heavy-armor', name: 'Armures lourdes' },
  shields: { id: 'shields', name: 'Boucliers' },
  simpleWeapons: { id: 'simple-weapons', name: 'Armes courantes' },
  martialWeapons: { id: 'martial-weapons', name: 'Armes de guerre' },
} satisfies Record<string, RuleRef>;

function feature(id: string, name: string, description: string, level?: number): Feature {
  return {
    id,
    name,
    description: [description],
    ...(level === undefined ? {} : { level }),
    actions: [],
    passive: [],
    automation: 'manual',
  };
}

function ref({ id, name }: { id: string; name: string }): RuleRef {
  return { id, name };
}

function skill(id: string): RuleRef {
  const found = MOCK_SKILLS.find((candidate) => candidate.id === id);
  if (found === undefined) {
    throw new Error(`Unknown mock skill ${id}.`);
  }
  return ref(found);
}

function refOption(
  id: string,
  refs: readonly RuleRef[],
): Species['choiceGroups'][number]['options'][number] {
  return { id, grants: refs.map((value) => ({ kind: 'ref', ref: value, quantity: 1 })) };
}

function abilityOption(ability: AbilityCode) {
  return { id: ability, grants: [{ kind: 'abilityBonus' as const, ability, value: 1 }] };
}

function levels(features: Record<number, Feature[]>, subclassLevel = 3): ClassLevel[] {
  return Array.from({ length: 20 }, (_, index) => {
    const level = index + 1;
    return {
      level,
      proficiencyBonus: 2 + Math.floor((level - 1) / 4),
      features: features[level] ?? [],
      subclassFeature: level === subclassLevel,
    };
  });
}

export const MOCK_ITEMS: readonly Item[] = [
  {
    category: 'gear',
    id: 'mock-compass',
    name: 'Boussole de cuivre',
    weightKg: 0.5,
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
  {
    category: 'armor',
    id: 'mock-chain-coat',
    name: 'Cotte de mailles',
    weightKg: 27.5,
    description: ['Armure lourde fictive.'],
    armorCategory: 'heavy',
    baseArmorClass: 16,
    dexterityCap: 0,
    strengthRequirement: 13,
    stealthDisadvantage: true,
  },
  {
    category: 'armor',
    id: 'mock-brigandine',
    name: 'Brigandine',
    weightKg: 10,
    description: ['Armure intermédiaire fictive.'],
    armorCategory: 'medium',
    baseArmorClass: 14,
    dexterityCap: 2,
    stealthDisadvantage: false,
  },
  {
    category: 'armor',
    id: 'mock-leather-vest',
    name: 'Armure de cuir',
    weightKg: 5,
    description: ['Armure légère fictive.'],
    armorCategory: 'light',
    baseArmorClass: 11,
    dexterityCap: null,
    stealthDisadvantage: false,
  },
  {
    category: 'armor',
    id: 'mock-round-shield',
    name: 'Bouclier rond',
    weightKg: 3,
    description: ['Bouclier fictif.'],
    armorCategory: 'shield',
    baseArmorClass: 2,
    dexterityCap: null,
    stealthDisadvantage: false,
  },
  {
    category: 'weapon',
    id: 'mock-longblade',
    name: 'Lame longue',
    weightKg: 1.5,
    description: ['Arme de guerre fictive.'],
    weaponCategory: 'martial',
    attackKind: 'melee',
    damage: { dice: '1d8', damageType: 'slashing' },
    versatileDice: '1d10',
    properties: ['versatile'],
  },
  {
    category: 'weapon',
    id: 'mock-hatchet',
    name: 'Hachette',
    weightKg: 1,
    description: ['Arme courante fictive.'],
    weaponCategory: 'simple',
    attackKind: 'melee',
    damage: { dice: '1d6', damageType: 'slashing' },
    properties: ['light', 'thrown'],
    rangeMeters: { normal: 6, long: 18 },
  },
  {
    category: 'weapon',
    id: 'mock-shortblade',
    name: 'Lame courte',
    weightKg: 1,
    description: ['Arme de guerre fictive.'],
    weaponCategory: 'martial',
    attackKind: 'melee',
    damage: { dice: '1d6', damageType: 'piercing' },
    properties: ['finesse', 'light'],
  },
  {
    category: 'weapon',
    id: 'mock-warbow',
    name: 'Arc de guet',
    weightKg: 1,
    description: ['Arme de guerre fictive.'],
    weaponCategory: 'martial',
    attackKind: 'ranged',
    damage: { dice: '1d8', damageType: 'piercing' },
    properties: ['ammunition', 'heavy', 'two-handed'],
    rangeMeters: { normal: 45, long: 180 },
  },
  {
    category: 'weapon',
    id: 'mock-knife',
    name: 'Couteau',
    weightKg: 0.5,
    description: ['Arme courante fictive.'],
    weaponCategory: 'simple',
    attackKind: 'melee',
    damage: { dice: '1d4', damageType: 'piercing' },
    properties: ['finesse', 'light', 'thrown'],
    rangeMeters: { normal: 6, long: 18 },
  },
  {
    category: 'weapon',
    id: 'mock-walking-staff',
    name: 'Bâton de marche',
    weightKg: 2,
    description: ['Arme courante fictive.'],
    weaponCategory: 'simple',
    attackKind: 'melee',
    damage: { dice: '1d6', damageType: 'bludgeoning' },
    versatileDice: '1d8',
    properties: ['versatile'],
  },
  {
    category: 'weapon',
    id: 'mock-flanged-mace',
    name: 'Masse à ailettes',
    weightKg: 2,
    description: ['Arme courante fictive.'],
    weaponCategory: 'simple',
    attackKind: 'melee',
    damage: { dice: '1d6', damageType: 'bludgeoning' },
    properties: [],
  },
  {
    category: 'gear',
    id: 'mock-arrows',
    name: 'Flèches',
    weightKg: 0.05,
    description: ['Munitions fictives.'],
  },
  {
    category: 'gear',
    id: 'mock-codex',
    name: 'Codex de sorts',
    weightKg: 1.5,
    description: ['Livre fictif où sont notés les sorts.'],
  },
  {
    category: 'gear',
    id: 'mock-focus-stone',
    name: 'Pierre de focalisation',
    weightKg: 0.5,
    description: ['Focaliseur fictif.'],
  },
  {
    category: 'gear',
    id: 'mock-reagent-pouch',
    name: 'Sacoche de réactifs',
    weightKg: 1,
    description: ['Sacoche fictive de composantes.'],
  },
  {
    category: 'gear',
    id: 'mock-chime',
    name: 'Carillon votif',
    weightKg: 0.5,
    description: ['Symbole fictif du Chantre.'],
  },
  {
    category: 'gear',
    id: 'mock-travel-clothes',
    name: 'Vêtements de voyage',
    weightKg: 2,
    description: ['Vêtements fictifs.'],
  },
  {
    category: 'gear',
    id: 'mock-flask',
    name: 'Gourde',
    weightKg: 2.5,
    description: ['Gourde fictive, pleine.'],
  },
  {
    category: 'pack',
    id: 'mock-trail-pack',
    name: 'Sac de piste',
    weightKg: 27,
    description: ['Paquetage fictif pour les longues marches.'],
    contents: [],
  },
  {
    category: 'pack',
    id: 'mock-delver-pack',
    name: 'Sac de galeries',
    weightKg: 30.5,
    description: ['Paquetage fictif pour les souterrains.'],
    contents: [],
  },
  {
    category: 'pack',
    id: 'mock-scholar-pack',
    name: 'Sac de lettré',
    weightKg: 5,
    description: ['Paquetage fictif pour l’étude.'],
    contents: [],
  },
  {
    category: 'pack',
    id: 'mock-pilgrim-pack',
    name: 'Sac de pèlerin',
    weightKg: 12,
    description: ['Paquetage fictif pour les pèlerinages.'],
    contents: [],
  },
];

function item(id: string): RuleRef {
  const found = MOCK_ITEMS.find((candidate) => candidate.id === id);
  if (found === undefined) {
    throw new Error(`Unknown mock item ${id}.`);
  }
  return ref(found);
}

function itemOption(id: string, items: readonly [string, number][]) {
  return {
    id,
    grants: items.map(([itemId, quantity]) => ({
      kind: 'ref' as const,
      ref: item(itemId),
      quantity,
    })),
  };
}

export const MOCK_SPECIES: readonly Species[] = [
  {
    id: 'mock-human',
    name: 'Voyageur',
    family: 'mock-human',
    size: 'medium',
    speedMeters: 9,
    abilityBonuses: [
      { ability: 'str', value: 1 },
      { ability: 'dex', value: 1 },
      { ability: 'con', value: 1 },
      { ability: 'int', value: 1 },
      { ability: 'wis', value: 1 },
      { ability: 'cha', value: 1 },
    ],
    traits: [
      feature(
        'mock-human-versatile',
        'Polyvalence',
        'Le voyageur progresse un peu dans tout ce qu’il entreprend.',
      ),
    ],
    languages: [LANGUAGES.common],
    choiceGroups: [
      {
        id: 'mock-human-language',
        choose: 1,
        options: [LANGUAGES.runic, LANGUAGES.sylvan, LANGUAGES.tidal].map((language) =>
          refOption(language.id, [language]),
        ),
        chosen: [],
      },
    ],
  },
  {
    id: 'mock-sylvan',
    name: 'Sylvain des cimes',
    family: 'mock-sylvan',
    size: 'medium',
    speedMeters: 10.5,
    abilityBonuses: [
      { ability: 'dex', value: 2 },
      { ability: 'wis', value: 1 },
    ],
    traits: [
      feature(
        'mock-sylvan-dim-sight',
        'Vision de la pénombre',
        'Voit dans la pénombre jusqu’à 18 m comme en pleine lumière.',
      ),
      feature(
        'mock-sylvan-canopy-step',
        'Pas de la canopée',
        'Se déplace sans bruit sous les arbres.',
      ),
    ],
    languages: [LANGUAGES.common, LANGUAGES.sylvan],
    choiceGroups: [],
  },
  {
    id: 'mock-stoneborn',
    name: 'Né-de-pierre',
    family: 'mock-stoneborn',
    size: 'medium',
    speedMeters: 7.5,
    abilityBonuses: [
      { ability: 'con', value: 2 },
      { ability: 'str', value: 1 },
    ],
    traits: [
      feature(
        'mock-stoneborn-dark-sight',
        'Regard des profondeurs',
        'Voit dans le noir jusqu’à 18 m, en nuances de gris.',
      ),
      feature(
        'mock-stoneborn-endurance',
        'Endurance de la roche',
        'Ne ralentit pas sous le poids d’une armure lourde.',
      ),
    ],
    languages: [LANGUAGES.common, LANGUAGES.runic],
    choiceGroups: [],
  },
  {
    id: 'mock-tidekin',
    name: 'Enfant des marées',
    family: 'mock-tidekin',
    size: 'small',
    speedMeters: 7.5,
    abilityBonuses: [{ ability: 'cha', value: 2 }],
    traits: [
      feature(
        'mock-tidekin-salt-breath',
        'Souffle salé',
        'Respire aussi bien dans l’eau qu’à l’air libre.',
      ),
    ],
    languages: [LANGUAGES.common, LANGUAGES.tidal],
    choiceGroups: [
      {
        id: 'mock-tidekin-abilities',
        choose: 2,
        options: (['str', 'dex', 'con', 'int', 'wis'] as const).map(abilityOption),
        chosen: [],
      },
    ],
  },
];

export const MOCK_CLASSES: readonly CharacterClass[] = [
  {
    id: 'mock-guardian',
    name: 'Gardien',
    hitDie: 'd10',
    primaryAbilities: ['str', 'con'],
    savingThrows: ['str', 'con'],
    proficiencies: {
      armor: [
        PROFICIENCIES.lightArmor,
        PROFICIENCIES.mediumArmor,
        PROFICIENCIES.heavyArmor,
        PROFICIENCIES.shields,
      ],
      weapons: [PROFICIENCIES.simpleWeapons, PROFICIENCIES.martialWeapons],
      tools: [],
    },
    choiceGroups: [
      {
        id: 'mock-guardian-skills',
        choose: 2,
        options: [
          'acrobatics',
          'athletics',
          'history',
          'insight',
          'intimidation',
          'perception',
          'survival',
        ].map((id) => refOption(id, [skill(id)])),
        chosen: [],
      },
      {
        id: 'mock-guardian-armor',
        choose: 1,
        options: [
          itemOption('chain-coat', [['mock-chain-coat', 1]]),
          itemOption('leather-and-bow', [
            ['mock-leather-vest', 1],
            ['mock-warbow', 1],
            ['mock-arrows', 20],
          ]),
        ],
        chosen: [],
      },
      {
        id: 'mock-guardian-weapons',
        choose: 1,
        options: [
          itemOption('blade-and-shield', [
            ['mock-longblade', 1],
            ['mock-round-shield', 1],
          ]),
          itemOption('two-hatchets', [['mock-hatchet', 2]]),
        ],
        chosen: [],
      },
    ],
    spellcasting: null,
    levels: levels({
      1: [
        feature(
          'mock-guardian-second-wind',
          'Second souffle',
          'Une fois par repos, regagne 1d10 + niveau PV par une action bonus.',
          1,
        ),
      ],
      2: [
        feature(
          'mock-guardian-surge',
          'Élan',
          'Une fois par repos, prend une action de plus pendant son tour.',
          2,
        ),
      ],
      3: [
        feature(
          'mock-guardian-oath',
          'Serment du rempart',
          'Protège un allié adjacent avec son bouclier.',
          3,
        ),
      ],
    }),
    subclasses: [],
  },
  {
    id: 'mock-pathfinder',
    name: 'Éclaireur',
    hitDie: 'd10',
    primaryAbilities: ['dex', 'wis'],
    savingThrows: ['str', 'dex'],
    proficiencies: {
      armor: [PROFICIENCIES.lightArmor, PROFICIENCIES.mediumArmor, PROFICIENCIES.shields],
      weapons: [PROFICIENCIES.simpleWeapons, PROFICIENCIES.martialWeapons],
      tools: [],
    },
    choiceGroups: [
      {
        id: 'mock-pathfinder-skills',
        choose: 3,
        options: [
          'animal-handling',
          'athletics',
          'insight',
          'investigation',
          'nature',
          'perception',
          'stealth',
          'survival',
        ].map((id) => refOption(id, [skill(id)])),
        chosen: [],
      },
      {
        id: 'mock-pathfinder-armor',
        choose: 1,
        options: [
          itemOption('brigandine', [['mock-brigandine', 1]]),
          itemOption('leather', [['mock-leather-vest', 1]]),
        ],
        chosen: [],
      },
      {
        id: 'mock-pathfinder-weapons',
        choose: 1,
        options: [
          itemOption('two-shortblades', [['mock-shortblade', 2]]),
          itemOption('two-hatchets', [['mock-hatchet', 2]]),
        ],
        chosen: [],
      },
      {
        id: 'mock-pathfinder-pack',
        choose: 1,
        options: [
          itemOption('trail-pack', [['mock-trail-pack', 1]]),
          itemOption('delver-pack', [['mock-delver-pack', 1]]),
        ],
        chosen: [],
      },
    ],
    spellcasting: {
      ability: 'wis',
      preparation: 'known',
      slotProgression: 'standard',
      slotsByLevel: [
        { level: 2, slots: [{ slotLevel: 1, count: 2 }] },
        { level: 3, slots: [{ slotLevel: 1, count: 3 }] },
      ],
      cantripsKnownByLevel: [],
      spellsKnownByLevel: [
        { level: 2, count: 2 },
        { level: 3, count: 3 },
      ],
    },
    levels: levels({
      1: [
        feature(
          'mock-pathfinder-quarry',
          'Proie désignée',
          'Avantage pour pister le type de créature choisi.',
          1,
        ),
        feature(
          'mock-pathfinder-wayfinder',
          'Sens du chemin',
          'Ne se perd jamais dans un terrain familier.',
          1,
        ),
      ],
      2: [feature('mock-pathfinder-style', 'Style de tir', '+2 aux jets d’attaque à distance.', 2)],
    }),
    subclasses: [],
  },
  {
    id: 'mock-weaver',
    name: 'Tisse-sort',
    hitDie: 'd6',
    primaryAbilities: ['int'],
    savingThrows: ['int', 'wis'],
    proficiencies: {
      armor: [],
      weapons: [item('mock-knife'), item('mock-walking-staff')],
      tools: [],
    },
    choiceGroups: [
      {
        id: 'mock-weaver-skills',
        choose: 2,
        options: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'religion'].map(
          (id) => refOption(id, [skill(id)]),
        ),
        chosen: [],
      },
      {
        id: 'mock-weaver-weapon',
        choose: 1,
        options: [
          itemOption('staff', [['mock-walking-staff', 1]]),
          itemOption('knife', [['mock-knife', 1]]),
        ],
        chosen: [],
      },
      {
        id: 'mock-weaver-focus',
        choose: 1,
        options: [
          itemOption('reagent-pouch', [['mock-reagent-pouch', 1]]),
          itemOption('focus-stone', [['mock-focus-stone', 1]]),
        ],
        chosen: [],
      },
      {
        id: 'mock-weaver-pack',
        choose: 1,
        options: [
          itemOption('scholar-pack', [['mock-scholar-pack', 1]]),
          itemOption('trail-pack', [['mock-trail-pack', 1]]),
        ],
        chosen: [],
      },
    ],
    spellcasting: {
      ability: 'int',
      preparation: 'known',
      slotProgression: 'standard',
      slotsByLevel: [
        { level: 1, slots: [{ slotLevel: 1, count: 2 }] },
        { level: 2, slots: [{ slotLevel: 1, count: 3 }] },
        {
          level: 3,
          slots: [
            { slotLevel: 1, count: 4 },
            { slotLevel: 2, count: 2 },
          ],
        },
      ],
      cantripsKnownByLevel: [{ level: 1, count: 3 }],
      spellsKnownByLevel: [
        { level: 1, count: 2 },
        { level: 2, count: 3 },
        { level: 3, count: 4 },
      ],
    },
    levels: levels(
      {
        1: [
          feature(
            'mock-weaver-recovery',
            'Reprise du fil',
            'Récupère un emplacement de sort pendant un repos court.',
            1,
          ),
        ],
      },
      2,
    ),
    subclasses: [],
  },
  {
    id: 'mock-cantor',
    name: 'Chantre',
    hitDie: 'd8',
    primaryAbilities: ['wis', 'cha'],
    savingThrows: ['wis', 'cha'],
    proficiencies: {
      armor: [PROFICIENCIES.lightArmor, PROFICIENCIES.mediumArmor, PROFICIENCIES.shields],
      weapons: [PROFICIENCIES.simpleWeapons],
      tools: [],
    },
    choiceGroups: [
      {
        id: 'mock-cantor-skills',
        choose: 2,
        options: ['history', 'insight', 'medicine', 'performance', 'persuasion', 'religion'].map(
          (id) => refOption(id, [skill(id)]),
        ),
        chosen: [],
      },
      {
        id: 'mock-cantor-weapon',
        choose: 1,
        options: [
          itemOption('mace', [['mock-flanged-mace', 1]]),
          itemOption('staff', [['mock-walking-staff', 1]]),
        ],
        chosen: [],
      },
      {
        id: 'mock-cantor-armor',
        choose: 1,
        options: [
          itemOption('brigandine', [['mock-brigandine', 1]]),
          itemOption('leather', [['mock-leather-vest', 1]]),
        ],
        chosen: [],
      },
    ],
    spellcasting: {
      ability: 'wis',
      preparation: 'known',
      slotProgression: 'standard',
      slotsByLevel: [
        { level: 1, slots: [{ slotLevel: 1, count: 2 }] },
        { level: 2, slots: [{ slotLevel: 1, count: 3 }] },
        {
          level: 3,
          slots: [
            { slotLevel: 1, count: 4 },
            { slotLevel: 2, count: 2 },
          ],
        },
      ],
      cantripsKnownByLevel: [{ level: 1, count: 2 }],
      spellsKnownByLevel: [
        { level: 1, count: 2 },
        { level: 2, count: 3 },
        { level: 3, count: 4 },
      ],
    },
    levels: levels({
      1: [
        feature(
          'mock-cantor-hymn',
          'Hymne apaisant',
          'Ses alliés à 9 m regagnent 1 PV au début du combat.',
          1,
        ),
      ],
    }),
    subclasses: [],
  },
];

export const MOCK_CLASS_STARTING_ITEMS: Readonly<Record<string, readonly ItemQuantity[]>> = {
  'mock-guardian': [{ item: item('mock-trail-pack'), quantity: 1 }],
  'mock-pathfinder': [
    { item: item('mock-warbow'), quantity: 1 },
    { item: item('mock-arrows'), quantity: 20 },
  ],
  'mock-weaver': [{ item: item('mock-codex'), quantity: 1 }],
  'mock-cantor': [
    { item: item('mock-round-shield'), quantity: 1 },
    { item: item('mock-chime'), quantity: 1 },
    { item: item('mock-pilgrim-pack'), quantity: 1 },
  ],
};

export const MOCK_BACKGROUNDS: readonly Background[] = [
  {
    id: 'mock-traveler',
    name: 'Voyageur',
    proficiencies: [
      { type: 'proficiency', kind: 'skill', ref: 'history', expertise: false },
      { type: 'proficiency', kind: 'skill', ref: 'survival', expertise: false },
    ],
    choiceGroups: [
      {
        id: 'mock-traveler-languages',
        choose: 2,
        options: [LANGUAGES.runic, LANGUAGES.sylvan, LANGUAGES.tidal, LANGUAGES.deep].map(
          (language) => refOption(language.id, [language]),
        ),
        chosen: [],
      },
    ],
    equipment: [
      { item: item('mock-compass'), quantity: 1 },
      { item: item('mock-travel-clothes'), quantity: 1 },
      { item: item('mock-flask'), quantity: 1 },
    ],
    feature: feature(
      'mock-feature',
      'Sur la route',
      'Contenu fictif réservé aux tests et aux aperçus locaux.',
    ),
    description: ['Historique fictif pour les données simulées.'],
  },
];

function spell(
  id: string,
  name: string,
  level: number,
  school: string,
  classes: readonly string[],
  description: string,
): Spell {
  return {
    id,
    name,
    level,
    school,
    components: { verbal: true, somatic: true, material: null },
    ritual: false,
    classes: classes.map((classId) => {
      const characterClass = MOCK_CLASSES.find((candidate) => candidate.id === classId);
      if (characterClass === undefined) {
        throw new Error(`Unknown mock class ${classId}.`);
      }
      return ref(characterClass);
    }),
    actions: [],
    automation: 'manual',
    description: [description],
  };
}

export const MOCK_SPELLS: readonly Spell[] = [
  spell(
    'mock-lumen',
    'Lueur',
    0,
    'evocation',
    ['mock-weaver', 'mock-cantor'],
    'Sort fictif pour les données simulées.',
  ),
  spell(
    'mock-spark',
    'Étincelle',
    0,
    'evocation',
    ['mock-weaver'],
    'Une étincelle frappe une cible à 18 m.',
  ),
  spell(
    'mock-carried-whisper',
    'Murmure porté',
    0,
    'transmutation',
    ['mock-weaver', 'mock-cantor'],
    'Un message murmuré atteint une créature à 36 m.',
  ),
  spell(
    'mock-phantom-hand',
    'Main fantôme',
    0,
    'conjuration',
    ['mock-weaver'],
    'Une main spectrale manipule un objet léger.',
  ),
  spell(
    'mock-blessed-ember',
    'Braise bénie',
    0,
    'evocation',
    ['mock-cantor'],
    'Une braise sacrée brûle une cible visible.',
  ),
  spell(
    'mock-frost-dart',
    'Dard de givre',
    1,
    'evocation',
    ['mock-weaver'],
    'Trois dards de givre touchent automatiquement.',
  ),
  spell(
    'mock-mist-shield',
    'Bouclier de brume',
    1,
    'abjuration',
    ['mock-weaver'],
    'Réaction : +5 à la CA jusqu’au prochain tour.',
  ),
  spell(
    'mock-drowse',
    'Assoupissement',
    1,
    'enchantment',
    ['mock-weaver'],
    'Endort des créatures dans une sphère de 6 m.',
  ),
  spell(
    'mock-mending-light',
    'Lumière réparatrice',
    1,
    'evocation',
    ['mock-cantor', 'mock-pathfinder'],
    'Une créature touchée regagne 1d8 PV.',
  ),
  spell(
    'mock-path-blessing',
    'Bénédiction du chemin',
    1,
    'enchantment',
    ['mock-cantor'],
    'Trois créatures ajoutent 1d4 à leurs jets.',
  ),
  spell(
    'mock-aura-sense',
    'Sens des auras',
    1,
    'divination',
    ['mock-weaver', 'mock-cantor', 'mock-pathfinder'],
    'Perçoit la magie à 9 m pendant 10 minutes.',
  ),
];

export const MOCK_CONDITIONS: readonly Condition[] = [
  {
    id: 'mock-dazed',
    name: 'Étourdi',
    description: ['État fictif pour les données simulées.'],
    passive: [],
    automation: 'manual',
  },
];
