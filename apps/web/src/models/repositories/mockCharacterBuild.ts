import {
  calculateArmorClass,
  calculateInitiative,
  calculateMaxHitPoints,
  calculatePassivePerception,
  calculateSavingThrows,
  getAbilityScores,
  type HitDie,
  type ProficiencyBonus,
} from '@lanterne/rules-engine';
import type {
  AbilityAssignmentInput,
  AbilityCode,
  AbilityMethod,
  AbilityScores,
  Background,
  CharacterClass,
  CharacterSheet,
  ChoiceGroup,
  CreationStep,
  CreationWarning,
  InventoryEntry,
  Item,
  RuleRef,
  Species,
} from '../api/schema';
import {
  MOCK_BACKGROUNDS,
  MOCK_CLASSES,
  MOCK_CLASS_STARTING_ITEMS,
  MOCK_ITEMS,
  MOCK_SKILLS,
  MOCK_SPECIES,
  MOCK_SPELLS,
} from './mockRulesData';

export type MockChoices = Readonly<Record<string, readonly string[]>>;

export interface MockCharacterBuild {
  characterId: string;
  level: number;
  abilityMethod: AbilityMethod | null;
  baseAbilities: AbilityAssignmentInput | null;
  choices: MockChoices;
}

export const CREATION_STEPS: readonly CreationStep[] = [
  'species',
  'class',
  'background',
  'abilities',
  'proficiencies',
  'equipment',
  'spells',
];

export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_COSTS: readonly { score: number; cost: number }[] = [
  { score: 8, cost: 0 },
  { score: 9, cost: 1 },
  { score: 10, cost: 2 },
  { score: 11, cost: 3 },
  { score: 12, cost: 4 },
  { score: 13, cost: 5 },
  { score: 14, cost: 7 },
  { score: 15, cost: 9 },
];
export const STANDARD_ARRAY: readonly number[] = [15, 14, 13, 12, 10, 8];

const ABILITY_CODES: readonly AbilityCode[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SPECIES_GROUP = 'species';
const CLASS_GROUP = 'class';
const BACKGROUND_GROUP = 'background';
const CARRY_KILOGRAMS_PER_STRENGTH = 7.5;

function selected(choices: MockChoices, groupId: string): string | undefined {
  return choices[groupId]?.[0];
}

export function chosenSpecies(choices: MockChoices): Species | undefined {
  return MOCK_SPECIES.find(({ id }) => id === selected(choices, SPECIES_GROUP));
}

export function chosenClass(choices: MockChoices): CharacterClass | undefined {
  return MOCK_CLASSES.find(({ id }) => id === selected(choices, CLASS_GROUP));
}

export function chosenBackground(choices: MockChoices): Background | undefined {
  return MOCK_BACKGROUNDS.find(({ id }) => id === selected(choices, BACKGROUND_GROUP));
}

function ref({ id, name }: { id: string; name: string }): RuleRef {
  return { id, name };
}

function singleChoiceGroup(id: string, entries: readonly { id: string; name: string }[]) {
  return {
    id,
    choose: 1,
    options: entries.map((entry) => ({
      id: entry.id,
      grants: [{ kind: 'ref' as const, ref: ref(entry), quantity: 1 }],
    })),
    chosen: [],
  } satisfies ChoiceGroup;
}

function isSkillGroup(group: ChoiceGroup): boolean {
  return group.options.every((option) =>
    option.grants.every(
      (grant) => grant.kind === 'ref' && MOCK_SKILLS.some(({ id }) => id === grant.ref.id),
    ),
  );
}

function isItemGroup(group: ChoiceGroup): boolean {
  return group.options.every((option) =>
    option.grants.every(
      (grant) => grant.kind === 'ref' && MOCK_ITEMS.some(({ id }) => id === grant.ref.id),
    ),
  );
}

function backgroundSkills(background: Background | undefined): string[] {
  return (background?.proficiencies ?? [])
    .filter(({ kind }) => kind === 'skill')
    .map(({ ref: skillId }) => skillId);
}

function countAtLevel(entries: readonly { level: number; count: number }[], level: number): number {
  return entries.filter((entry) => entry.level <= level).at(-1)?.count ?? 0;
}

function spellGroups(characterClass: CharacterClass, level: number): ChoiceGroup[] {
  const spellcasting = characterClass.spellcasting;
  if (spellcasting === null) {
    return [];
  }
  const cantrips = countAtLevel(spellcasting.cantripsKnownByLevel, level);
  const spells = countAtLevel(spellcasting.spellsKnownByLevel ?? [], level);
  const classSpells = (spellLevel: number) =>
    MOCK_SPELLS.filter(
      (spell) =>
        spell.level === spellLevel && spell.classes.some(({ id }) => id === characterClass.id),
    );
  const groups: ChoiceGroup[] = [];
  if (cantrips > 0) {
    groups.push({
      ...singleChoiceGroup(`${characterClass.id}-cantrips`, classSpells(0)),
      choose: cantrips,
    });
  }
  if (spells > 0) {
    groups.push({
      ...singleChoiceGroup(`${characterClass.id}-spells`, classSpells(1)),
      choose: spells,
    });
  }
  return groups;
}

function stepGroups(step: CreationStep, choices: MockChoices, level: number): ChoiceGroup[] {
  const species = chosenSpecies(choices);
  const characterClass = chosenClass(choices);
  const background = chosenBackground(choices);
  switch (step) {
    case 'species':
      return [singleChoiceGroup(SPECIES_GROUP, MOCK_SPECIES), ...(species?.choiceGroups ?? [])];
    case 'class':
      return [singleChoiceGroup(CLASS_GROUP, MOCK_CLASSES)];
    case 'background':
      return [
        singleChoiceGroup(BACKGROUND_GROUP, MOCK_BACKGROUNDS),
        ...(background?.choiceGroups ?? []),
      ];
    case 'abilities':
      return [];
    case 'proficiencies': {
      const granted = backgroundSkills(background);
      return (characterClass?.choiceGroups ?? []).filter(isSkillGroup).map((group) => ({
        ...group,
        options: group.options.filter(({ id }) => !granted.includes(id)),
      }));
    }
    case 'equipment':
      return (characterClass?.choiceGroups ?? []).filter(isItemGroup);
    case 'spells':
      return characterClass === undefined ? [] : spellGroups(characterClass, level);
  }
}

export function creationGroups(
  step: CreationStep,
  choices: MockChoices,
  level: number,
): ChoiceGroup[] {
  return stepGroups(step, choices, level).map((group) => ({
    ...group,
    chosen: [...(choices[group.id] ?? [])],
  }));
}

export function allCreationGroups(choices: MockChoices, level: number): ChoiceGroup[] {
  return CREATION_STEPS.flatMap((step) => creationGroups(step, choices, level));
}

export function keepValidChoices(choices: MockChoices, level: number): Record<string, string[]> {
  let current: Record<string, string[]> = Object.fromEntries(
    Object.entries(choices).map(([groupId, optionIds]) => [groupId, [...optionIds]]),
  );
  for (;;) {
    const groups = allCreationGroups(current, level);
    const next: Record<string, string[]> = {};
    for (const group of groups) {
      const kept = (current[group.id] ?? []).filter((optionId) =>
        group.options.some(({ id }) => id === optionId),
      );
      if (kept.length > 0) {
        next[group.id] = kept;
      }
    }
    if (JSON.stringify(next) === JSON.stringify(current)) {
      return next;
    }
    current = next;
  }
}

function isGroupComplete(group: ChoiceGroup): boolean {
  return group.chosen.length === Math.min(group.choose, group.options.length);
}

const STEP_PREREQUISITES: Partial<Record<CreationStep, 'class'>> = {
  proficiencies: 'class',
  equipment: 'class',
  spells: 'class',
};

const WARNING_CODES: Record<CreationStep, string> = {
  species: 'species_not_chosen',
  class: 'class_not_chosen',
  background: 'background_not_chosen',
  abilities: 'abilities_not_assigned',
  proficiencies: 'proficiencies_not_chosen',
  equipment: 'equipment_not_chosen',
  spells: 'spells_not_chosen',
};

export function creationProgress(build: MockCharacterBuild): {
  completedSteps: CreationStep[];
  warnings: CreationWarning[];
} {
  const completedSteps: CreationStep[] = [];
  const warnings: CreationWarning[] = [];
  for (const step of CREATION_STEPS) {
    if (step === 'abilities') {
      if (build.abilityMethod !== null && build.baseAbilities !== null) {
        completedSteps.push(step);
      } else {
        warnings.push({ code: WARNING_CODES.abilities });
      }
      continue;
    }
    if (STEP_PREREQUISITES[step] === 'class' && chosenClass(build.choices) === undefined) {
      warnings.push({ code: WARNING_CODES[step] });
      continue;
    }
    const incomplete = creationGroups(step, build.choices, build.level).filter(
      (group) => !isGroupComplete(group),
    );
    if (incomplete.length === 0) {
      completedSteps.push(step);
    }
    for (const group of incomplete) {
      warnings.push({ code: WARNING_CODES[step], groupId: group.id });
    }
  }
  return { completedSteps, warnings };
}

function grantedRefs(choices: MockChoices, level: number): { ref: RuleRef; quantity: number }[] {
  return allCreationGroups(choices, level).flatMap((group) =>
    group.options
      .filter(({ id }) => group.chosen.includes(id))
      .flatMap(({ grants }) =>
        grants.flatMap((grant) =>
          grant.kind === 'ref' ? [{ ref: grant.ref, quantity: grant.quantity }] : [],
        ),
      ),
  );
}

export function abilityBonuses(choices: MockChoices, level: number): Record<AbilityCode, number> {
  const bonuses: Record<AbilityCode, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  for (const bonus of chosenSpecies(choices)?.abilityBonuses ?? []) {
    bonuses[bonus.ability] += bonus.value;
  }
  for (const group of allCreationGroups(choices, level)) {
    for (const option of group.options.filter(({ id }) => group.chosen.includes(id))) {
      for (const grant of option.grants) {
        if (grant.kind === 'abilityBonus') {
          bonuses[grant.ability] += grant.value;
        }
      }
    }
  }
  return bonuses;
}

function totalAbilities(build: MockCharacterBuild): AbilityScores | null {
  if (build.baseAbilities === null) {
    return null;
  }
  const bonuses = abilityBonuses(build.choices, build.level);
  const base = build.baseAbilities;
  return getAbilityScores({
    str: base.str + bonuses.str,
    dex: base.dex + bonuses.dex,
    con: base.con + bonuses.con,
    int: base.int + bonuses.int,
    wis: base.wis + bonuses.wis,
    cha: base.cha + bonuses.cha,
  });
}

function isProficiencyBonus(value: number): value is ProficiencyBonus {
  return [2, 3, 4, 5, 6].includes(value);
}

function proficiencyBonus(
  characterClass: CharacterClass | undefined,
  level: number,
): ProficiencyBonus {
  const value =
    characterClass?.levels.find((entry) => entry.level === level)?.proficiencyBonus ??
    2 + Math.floor((level - 1) / 4);
  return isProficiencyBonus(value) ? value : 2;
}

function isHitDie(value: string): value is HitDie {
  return ['d6', 'd8', 'd10', 'd12'].includes(value);
}

function itemById(itemId: string): Item | undefined {
  return MOCK_ITEMS.find(({ id }) => id === itemId);
}

function inventoryEntryId(characterId: string, index: number): string {
  return `00000000-0000-4000-9${String(index).padStart(3, '0')}-${characterId.slice(-12)}`;
}

function startingInventory(build: MockCharacterBuild): InventoryEntry[] {
  const characterClass = chosenClass(build.choices);
  const background = chosenBackground(build.choices);
  const chosenItems = grantedRefs(build.choices, build.level).filter(({ ref: granted }) =>
    MOCK_ITEMS.some(({ id }) => id === granted.id),
  );
  const items = [
    ...(background?.equipment ?? []).map(({ item, quantity }) => ({ ref: item, quantity })),
    ...(characterClass === undefined
      ? []
      : (MOCK_CLASS_STARTING_ITEMS[characterClass.id] ?? [])
    ).map(({ item, quantity }) => ({ ref: item, quantity })),
    ...chosenItems,
  ];
  let armorEquipped = false;
  let shieldEquipped = false;
  return items.map(({ ref: itemRef, quantity }, index) => {
    const item = itemById(itemRef.id);
    let equipped = item?.category === 'weapon';
    if (item?.category === 'armor') {
      if (item.armorCategory === 'shield' && !shieldEquipped) {
        shieldEquipped = true;
        equipped = true;
      } else if (item.armorCategory !== 'shield' && !armorEquipped) {
        armorEquipped = true;
        equipped = true;
      }
    }
    return {
      id: inventoryEntryId(build.characterId, index),
      item: ref(itemRef),
      customName: null,
      quantity,
      equipped,
      weight: Math.round((item?.weightKg ?? 0) * quantity * 100) / 100,
    };
  });
}

export function armorClassFor(abilities: AbilityScores, inventory: readonly InventoryEntry[]) {
  const equippedArmor = inventory
    .filter(({ equipped }) => equipped)
    .map(({ item }) => (item === null ? undefined : itemById(item.id)))
    .filter((item): item is Item & { category: 'armor' } => item?.category === 'armor');
  const armor = equippedArmor.find(({ armorCategory }) => armorCategory !== 'shield');
  const shield = equippedArmor.find(({ armorCategory }) => armorCategory === 'shield');
  return calculateArmorClass({
    abilities,
    armor:
      armor === undefined
        ? null
        : { id: armor.id, baseArmorClass: armor.baseArmorClass, dexterityCap: armor.dexterityCap },
    shield: shield === undefined ? null : { id: shield.id, bonus: shield.baseArmorClass },
    unarmoredDefense: null,
  });
}

function features(build: MockCharacterBuild): CharacterSheet['features'] {
  const species = chosenSpecies(build.choices);
  const characterClass = chosenClass(build.choices);
  const background = chosenBackground(build.choices);
  const speciesFeatures =
    species === undefined
      ? []
      : species.traits.map((trait) => ({
          id: trait.id,
          name: trait.name,
          source: ref(species),
          level: 1,
        }));
  const classFeatures =
    characterClass === undefined
      ? []
      : characterClass.levels
          .filter(({ level }) => level <= build.level)
          .flatMap(({ level, features: gained }) =>
            gained.map((feature) => ({
              id: feature.id,
              name: feature.name,
              source: ref(characterClass),
              level,
            })),
          );
  const backgroundFeatures =
    background === undefined
      ? []
      : [
          {
            id: background.feature.id,
            name: background.feature.name,
            source: ref(background),
            level: 1,
          },
        ];
  return [...speciesFeatures, ...classFeatures, ...backgroundFeatures];
}

function spellcasting(
  build: MockCharacterBuild,
  abilities: AbilityScores | null,
  bonus: number,
): CharacterSheet['spellcasting'] {
  const characterClass = chosenClass(build.choices);
  const classSpellcasting = characterClass?.spellcasting ?? null;
  if (characterClass === undefined || classSpellcasting === null || abilities === null) {
    return null;
  }
  const slots =
    (classSpellcasting.slotsByLevel ?? []).filter(({ level }) => level <= build.level).at(-1)
      ?.slots ?? [];
  const cantrips = countAtLevel(classSpellcasting.cantripsKnownByLevel, build.level);
  if (slots.length === 0 && cantrips === 0) {
    return null;
  }
  const modifier = abilities[classSpellcasting.ability].modifier;
  const spellIds = [
    ...(build.choices[`${characterClass.id}-cantrips`] ?? []),
    ...(build.choices[`${characterClass.id}-spells`] ?? []),
  ];
  return {
    ability: classSpellcasting.ability,
    saveDc: 8 + bonus + modifier,
    attackBonus: bonus + modifier,
    slots: slots.map(({ slotLevel, count }) => ({ level: slotLevel, max: count, used: 0 })),
    spells: MOCK_SPELLS.filter(({ id }) => spellIds.includes(id)).map(ref),
  };
}

export type DerivedSheet = Pick<
  CharacterSheet,
  | 'species'
  | 'class'
  | 'background'
  | 'abilities'
  | 'proficiencyBonus'
  | 'armorClass'
  | 'initiative'
  | 'speed'
  | 'passivePerception'
  | 'hitPoints'
  | 'hitDice'
  | 'savingThrows'
  | 'skills'
  | 'proficiencies'
  | 'features'
  | 'spellcasting'
  | 'inventory'
  | 'carryWeight'
>;

export function deriveSheet(build: MockCharacterBuild): DerivedSheet {
  const species = chosenSpecies(build.choices);
  const characterClass = chosenClass(build.choices);
  const background = chosenBackground(build.choices);
  const abilities = totalAbilities(build);
  const bonus = proficiencyBonus(characterClass, build.level);
  const granted = grantedRefs(build.choices, build.level);
  const proficientSkills = new Set([
    ...backgroundSkills(background),
    ...granted
      .map(({ ref: grantedRef }) => grantedRef.id)
      .filter((id) => MOCK_SKILLS.some((skill) => skill.id === id)),
  ]);
  const languages = [
    ...(species?.languages ?? []),
    ...granted
      .map(({ ref: grantedRef }) => grantedRef)
      .filter(({ id }) => ['runic', 'sylvan', 'tidal', 'deep', 'common'].includes(id)),
  ].filter((language, index, all) => all.findIndex(({ id }) => id === language.id) === index);
  const inventory = startingInventory(build);
  const hitDie = characterClass?.hitDie;
  const hitPointMaximum =
    abilities === null || hitDie === undefined || !isHitDie(hitDie)
      ? null
      : calculateMaxHitPoints({
          level: build.level,
          hitDie,
          constitutionModifier: abilities.con.modifier,
          hitPointMaximumEffects: [],
          method: 'average',
        });

  return {
    species: species === undefined ? null : ref(species),
    class: characterClass === undefined ? null : ref(characterClass),
    background: background === undefined ? null : ref(background),
    abilities,
    proficiencyBonus: bonus,
    armorClass: abilities === null ? null : armorClassFor(abilities, inventory),
    initiative: abilities === null ? null : calculateInitiative({ abilities }),
    speed: species?.speedMeters ?? null,
    passivePerception:
      abilities === null
        ? null
        : calculatePassivePerception({
            abilities,
            proficiencyBonus: bonus,
            proficiency: proficientSkills.has('perception') ? 'proficient' : 'none',
          }),
    hitPoints:
      hitPointMaximum === null
        ? null
        : { current: hitPointMaximum, max: hitPointMaximum, temporary: 0 },
    hitDice:
      hitDie === undefined ? null : { die: hitDie, total: build.level, remaining: build.level },
    savingThrows:
      abilities === null
        ? []
        : calculateSavingThrows({
            abilities,
            proficiencyBonus: bonus,
            proficientAbilities: [...(characterClass?.savingThrows ?? [])],
          }),
    skills:
      abilities === null
        ? []
        : MOCK_SKILLS.map((skill) => {
            const proficient = proficientSkills.has(skill.id);
            return {
              skill: ref(skill),
              ability: skill.ability,
              modifier: abilities[skill.ability].modifier + (proficient ? bonus : 0),
              proficient,
            };
          }),
    proficiencies: {
      armor: [...(characterClass?.proficiencies.armor ?? [])],
      weapons: [...(characterClass?.proficiencies.weapons ?? [])],
      tools: [...(characterClass?.proficiencies.tools ?? [])],
      languages,
    },
    features: features(build),
    spellcasting: spellcasting(build, abilities, bonus),
    inventory,
    carryWeight:
      abilities === null
        ? null
        : {
            current:
              Math.round(inventory.reduce((total, { weight }) => total + weight, 0) * 100) / 100,
            capacity: abilities.str.score * CARRY_KILOGRAMS_PER_STRENGTH,
          },
  };
}

export function isAbilityCode(value: string): value is AbilityCode {
  return ABILITY_CODES.some((ability) => ability === value);
}

export function abilityAssignmentError(
  method: AbilityMethod,
  assignment: AbilityAssignmentInput,
  rolledValues: readonly number[] | undefined,
): string | null {
  const values = ABILITY_CODES.map((ability) => assignment[ability]);
  if (values.some((value) => !Number.isInteger(value))) {
    return 'invalid_score';
  }
  const sameValues = (expected: readonly number[]) =>
    JSON.stringify([...values].sort((a, b) => a - b)) ===
    JSON.stringify([...expected].sort((a, b) => a - b));
  if (method === 'standardArray') {
    return sameValues(STANDARD_ARRAY) ? null : 'not_standard_array';
  }
  if (method === 'roll') {
    return rolledValues !== undefined && sameValues(rolledValues) ? null : 'not_rolled_values';
  }
  const costs = values.map((value) => POINT_BUY_COSTS.find(({ score }) => score === value)?.cost);
  if (costs.some((cost) => cost === undefined)) {
    return 'out_of_range';
  }
  const total = costs.reduce<number>((sum, cost) => sum + (cost ?? 0), 0);
  return total > POINT_BUY_BUDGET ? 'points_exceeded' : null;
}

export const MOCK_MAX_LEVEL = 5;

export function levelUpHitDieAverage(hitDie: string): number | null {
  if (!isHitDie(hitDie)) {
    return null;
  }
  const withLevels = (level: number) =>
    calculateMaxHitPoints({
      level,
      hitDie,
      constitutionModifier: 0,
      hitPointMaximumEffects: [],
      method: 'average',
    });
  return withLevels(2) - withLevels(1);
}

export function classFeaturesAt(choices: MockChoices, level: number): RuleRef[] {
  const characterClass = chosenClass(choices);
  return (characterClass?.levels.find((entry) => entry.level === level)?.features ?? []).map(
    (feature) => ({ id: feature.id, name: feature.name }),
  );
}

export function levelUpGroups(choices: MockChoices, toLevel: number): ChoiceGroup[] {
  const before = new Map(
    creationGroups('spells', choices, toLevel - 1).map((group) => [group.id, group.choose]),
  );
  return creationGroups('spells', choices, toLevel).filter(
    (group) => group.choose > (before.get(group.id) ?? 0),
  );
}

export function buildAbilityScores(build: MockCharacterBuild): AbilityScores | null {
  return totalAbilities(build);
}
