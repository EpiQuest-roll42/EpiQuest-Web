import type {
  AbilityRolls,
  AbilityScores,
  ActiveEffect,
  AddEffectInput,
  AddInventoryItemInput,
  CharacterActionResult,
  CharacterOwnerView,
  CharacterRef,
  CharacterSummaryPage,
  CharacterView,
  CheckInput,
  CreationOptions,
  CreationStep,
  CurrencyInput,
  HitPointsAdjustmentInput,
  Id,
  LevelUpInput,
  LevelUpOptions,
  ParameterEffectId,
  Problem,
  RestInput,
  RollResult,
  RuleRef,
  UpdateCharacterInput,
  UpdateCreationInput,
  UpdateInventoryItemInput,
  UpdateResourcesInput,
  UserPublic,
  AbilityCode,
} from '../api/schema';
import { ApiError } from './ApiError';
import type { CharacterRepository } from './CharacterRepository';
import { createMockRollResult } from './mockDice';
import {
  MOCK_DEMO_CAMPAIGN_CHARACTERS,
  MOCK_DEMO_CAMPAIGN_NAMES,
  MOCK_DEMO_CHARACTER,
  MOCK_DEMO_CREATED_AT,
  MOCK_DEMO_IDS,
  MOCK_DEMO_UPDATED_AT,
} from './mockDemoData';
import { MOCK_USER } from './mockUserState';

const OWNER: UserPublic = {
  id: MOCK_USER.id,
  username: MOCK_USER.username,
};

const DEFAULT_ABILITY_SCORES = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
const ABILITY_CODES: AbilityCode[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SKILL_ABILITIES: Record<string, AbilityCode> = {
  acrobatics: 'dex',
  'animal-handling': 'wis',
  arcana: 'int',
  athletics: 'str',
  deception: 'cha',
  history: 'int',
  insight: 'wis',
  intimidation: 'cha',
  investigation: 'int',
  medicine: 'wis',
  nature: 'int',
  perception: 'wis',
  performance: 'cha',
  persuasion: 'cha',
  religion: 'int',
  'sleight-of-hand': 'dex',
  stealth: 'dex',
  survival: 'wis',
};

function isAbilityCode(value: string): value is AbilityCode {
  return ABILITY_CODES.some((ability) => ability === value);
}

interface MockCharacterState {
  characters: Map<string, CharacterOwnerView>;
  rolledAbilityScores: Map<string, number[]>;
  choices: Map<string, UpdateCreationInput['choices']>;
  nextId: number;
}

function createState(): MockCharacterState {
  const demoCharacter = completeCreation(
    createDraftCharacter(MOCK_DEMO_CHARACTER.id, MOCK_DEMO_CHARACTER.name),
  );
  demoCharacter.species = MOCK_DEMO_CHARACTER.species;
  demoCharacter.class = MOCK_DEMO_CHARACTER.class;
  demoCharacter.background = { id: 'mock-traveler', name: 'Voyageur' };
  demoCharacter.campaign = {
    id: MOCK_DEMO_IDS.playerCampaign,
    name: MOCK_DEMO_CAMPAIGN_NAMES.player,
  };
  demoCharacter.notes = 'À la recherche des anciennes routes des Brumes du Nord.';
  demoCharacter.createdAt = MOCK_DEMO_CREATED_AT;
  demoCharacter.updatedAt = MOCK_DEMO_UPDATED_AT;

  const campaignCharacters = MOCK_DEMO_CAMPAIGN_CHARACTERS.filter(
    ({ character }) => character.id !== demoCharacter.id,
  ).map(({ character, campaign }) => {
    const campaignCharacter = completeCreation(createDraftCharacter(character.id, character.name));
    campaignCharacter.species = character.species;
    campaignCharacter.class = character.class;
    campaignCharacter.campaign = campaign;
    campaignCharacter.createdAt = MOCK_DEMO_CREATED_AT;
    campaignCharacter.updatedAt = MOCK_DEMO_UPDATED_AT;
    return campaignCharacter;
  });

  return {
    characters: new Map(
      [demoCharacter, ...campaignCharacters].map((character) => [character.id, character]),
    ),
    rolledAbilityScores: new Map(),
    choices: new Map(),
    nextId: 22,
  };
}

function createProblem(
  status: number,
  type: string,
  title: string,
  detail: string,
  instance: string,
  errors?: Problem['errors'],
): Problem {
  return {
    type,
    title,
    status,
    detail,
    instance,
    ...(errors === undefined ? {} : { errors }),
  };
}

function createId(state: MockCharacterState): string {
  const id = `00000000-0000-4000-8000-${String(state.nextId).padStart(12, '0')}`;
  state.nextId += 1;
  return id;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function abilityScores(values: Record<keyof typeof DEFAULT_ABILITY_SCORES, number>): AbilityScores {
  return {
    str: { score: values.str, modifier: Math.floor((values.str - 10) / 2) },
    dex: { score: values.dex, modifier: Math.floor((values.dex - 10) / 2) },
    con: { score: values.con, modifier: Math.floor((values.con - 10) / 2) },
    int: { score: values.int, modifier: Math.floor((values.int - 10) / 2) },
    wis: { score: values.wis, modifier: Math.floor((values.wis - 10) / 2) },
    cha: { score: values.cha, modifier: Math.floor((values.cha - 10) / 2) },
  };
}

function createDraftCharacter(id: string, name: string): CharacterOwnerView {
  const now = new Date().toISOString();
  return {
    view: 'owner',
    id,
    name,
    status: 'draft',
    level: 1,
    owner: OWNER,
    species: null,
    class: null,
    subclass: null,
    background: null,
    abilities: null,
    proficiencyBonus: 2,
    armorClass: null,
    initiative: null,
    speed: null,
    passivePerception: null,
    hitPoints: null,
    hitDice: null,
    deathSaves: { successes: 0, failures: 0 },
    savingThrows: [],
    skills: [],
    proficiencies: { armor: [], weapons: [], tools: [], languages: [] },
    features: [],
    spellcasting: null,
    inventory: [],
    currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    carryWeight: null,
    effects: [],
    campaign: null,
    creation: { abilityMethod: null, completedSteps: [], warnings: [] },
    rulesetVersion: 'mock-ruleset',
    createdAt: now,
    updatedAt: now,
    notes: '',
  };
}

function notFound(characterId: string, instance = `/characters/${characterId}`): ApiError {
  return new ApiError(
    createProblem(
      404,
      '/problems/not-found',
      'Not Found',
      'The requested character was not found.',
      instance,
    ),
  );
}

function getCharacter(state: MockCharacterState, characterId: string): CharacterOwnerView {
  const character = state.characters.get(characterId);
  if (character === undefined) {
    throw notFound(characterId);
  }
  return character;
}

type ActiveCharacter = CharacterOwnerView & {
  hitPoints: NonNullable<CharacterOwnerView['hitPoints']>;
  hitDice: NonNullable<CharacterOwnerView['hitDice']>;
};

function isActiveCharacter(character: CharacterOwnerView): character is ActiveCharacter {
  return (
    character.status === 'active' && character.hitPoints !== null && character.hitDice !== null
  );
}

function toSummary(character: CharacterOwnerView) {
  return {
    id: character.id,
    name: character.name,
    status: character.status,
    level: character.level,
    species: character.species,
    class: character.class,
    campaign: character.campaign,
  };
}

function createCharacterRef(character: CharacterOwnerView): CharacterRef {
  return { id: character.id, name: character.name };
}

function createCharacterRoll(
  character: CharacterOwnerView,
  expression: string,
  context: RollResult['context'],
  visibility: RollResult['visibility'] = 'public',
  seed = 0,
): RollResult {
  return createMockRollResult(expression, {
    character: createCharacterRef(character),
    context,
    visibility,
    seed,
  });
}

function createRuleRef(id: string, name: string): RuleRef {
  return { id, name };
}

function updateTimestamp(character: CharacterOwnerView): void {
  character.updatedAt = new Date().toISOString();
}

function createCreationOptions(
  step: CreationStep,
  rolledValues: number[] | undefined,
): CreationOptions {
  return {
    step,
    groups: [],
    ...(step === 'abilities'
      ? {
          abilities: {
            methods: ['pointBuy', 'standardArray', 'roll'],
            pointBuyBudget: 27,
            pointBuyCosts: [
              { score: 8, cost: 0 },
              { score: 9, cost: 1 },
              { score: 10, cost: 2 },
              { score: 11, cost: 3 },
              { score: 12, cost: 4 },
              { score: 13, cost: 5 },
              { score: 14, cost: 7 },
              { score: 15, cost: 9 },
            ],
            standardArray: [15, 14, 13, 12, 10, 8],
            rolledValues: rolledValues ?? null,
          },
        }
      : {}),
  };
}

function completeCreation(character: CharacterOwnerView): CharacterOwnerView {
  const scores = character.abilities ?? abilityScores(DEFAULT_ABILITY_SCORES);
  const dexterityModifier = scores.dex.modifier;
  const constitutionModifier = scores.con.modifier;
  const hitPointMaximum = Math.max(1, 10 + constitutionModifier);
  const completedCharacter: CharacterOwnerView = {
    ...character,
    status: 'active',
    species: createRuleRef('human', 'Humain'),
    class: createRuleRef('fighter', 'Guerrier'),
    background: createRuleRef('soldier', 'Soldat'),
    abilities: scores,
    armorClass: {
      value: 10 + dexterityModifier,
      parts: [
        { source: { kind: 'base', ref: 'base' }, value: 10 },
        { source: { kind: 'ability', ref: 'dex' }, value: dexterityModifier },
      ],
    },
    initiative: {
      value: dexterityModifier,
      parts: [{ source: { kind: 'ability', ref: 'dex' }, value: dexterityModifier }],
    },
    speed: 9,
    passivePerception: {
      value: 10 + scores.wis.modifier,
      parts: [{ source: { kind: 'base', ref: 'base' }, value: 10 }],
    },
    hitPoints: { current: hitPointMaximum, max: hitPointMaximum, temporary: 0 },
    hitDice: { die: 'd10', total: 1, remaining: 1 },
    carryWeight: { current: 0, capacity: scores.str.score * 7.5 },
  };
  delete completedCharacter.creation;
  updateTimestamp(completedCharacter);
  return completedCharacter;
}

export function createMockCharacterRepository(): CharacterRepository {
  const state = createState();

  function getSheet(characterId: string): CharacterOwnerView {
    return getCharacter(state, characterId);
  }

  function getActiveSheet(characterId: string, instance: string): ActiveCharacter {
    const character = getSheet(characterId);
    if (!isActiveCharacter(character)) {
      throw new ApiError(
        createProblem(
          409,
          '/problems/conflict',
          'Conflict',
          'The character must be finalized before performing this action.',
          instance,
        ),
      );
    }
    return character;
  }

  function createActionResult(
    character: CharacterOwnerView,
    rolls: RollResult[] = [],
  ): CharacterActionResult {
    return { character: clone(character), rolls: clone(rolls) };
  }

  return {
    async list(params): Promise<CharacterSummaryPage> {
      const characters = [...state.characters.values()].filter(
        (character) => params?.status === undefined || character.status === params.status,
      );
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
            '/characters',
          ),
        );
      }

      const items = characters.slice(start, start + limit).map(toSummary);
      const nextOffset = start + items.length;
      return clone({
        items,
        nextCursor: nextOffset < characters.length ? String(nextOffset) : null,
      });
    },

    async create(input) {
      const character = createDraftCharacter(createId(state), input.name);
      state.characters.set(character.id, character);
      return clone(character);
    },

    async get(characterId): Promise<CharacterView> {
      return clone(getSheet(characterId));
    },

    async update(characterId, input: UpdateCharacterInput) {
      const character = getSheet(characterId);
      if (input.name !== undefined) {
        character.name = input.name;
      }
      if (input.notes !== undefined) {
        character.notes = input.notes;
      }
      updateTimestamp(character);
      return clone(character);
    },

    async delete(characterId): Promise<void> {
      if (!state.characters.delete(characterId)) {
        throw notFound(characterId);
      }
      state.rolledAbilityScores.delete(characterId);
      state.choices.delete(characterId);
    },

    async addEffect(characterId, input: AddEffectInput): Promise<ActiveEffect> {
      const character = getSheet(characterId);
      const effect: ActiveEffect = {
        id: createId(state),
        effect: clone(input.effect),
        source: null,
        remainingRounds: input.remainingRounds ?? null,
        hiddenFromPlayers: input.hiddenFromPlayers,
      };
      character.effects.push(effect);
      updateTimestamp(character);
      return clone(effect);
    },

    async removeEffect(characterId, effectId: ParameterEffectId): Promise<void> {
      const character = getSheet(characterId);
      const index = character.effects.findIndex((effect) => effect.id === effectId);
      if (index < 0) {
        throw notFound(characterId, `/characters/${characterId}/effects/${effectId}`);
      }
      character.effects.splice(index, 1);
      updateTimestamp(character);
    },

    async getCreationOptions(characterId, step): Promise<CreationOptions> {
      const character = getSheet(characterId);
      if (character.status !== 'draft') {
        throw new ApiError(
          createProblem(
            409,
            '/problems/conflict',
            'Conflict',
            'Creation options are only available for draft characters.',
            `/characters/${characterId}/creation/options`,
          ),
        );
      }
      return clone(createCreationOptions(step, state.rolledAbilityScores.get(characterId)));
    },

    async updateCreation(characterId, input: UpdateCreationInput) {
      const character = getSheet(characterId);
      if (character.status !== 'draft' || character.creation === undefined) {
        throw new ApiError(
          createProblem(
            409,
            '/problems/conflict',
            'Conflict',
            'Only draft characters can be updated during creation.',
            `/characters/${characterId}/creation`,
          ),
        );
      }
      if (input.abilityMethod !== undefined) {
        character.creation.abilityMethod = input.abilityMethod;
        if (!character.creation.completedSteps.includes('abilities')) {
          character.creation.completedSteps.push('abilities');
        }
      }
      if (input.abilityAssignment !== undefined) {
        character.abilities = abilityScores(input.abilityAssignment);
      }
      if (input.choices !== undefined) {
        state.choices.set(characterId, clone(input.choices));
      }
      updateTimestamp(character);
      return clone(character);
    },

    async finalizeCreation(characterId) {
      const character = getSheet(characterId);
      if (character.status !== 'draft') {
        throw new ApiError(
          createProblem(
            409,
            '/problems/conflict',
            'Conflict',
            'The character has already been finalized.',
            `/characters/${characterId}/creation/finalize`,
          ),
        );
      }
      const completedCharacter = completeCreation(character);
      state.characters.set(characterId, completedCharacter);
      return clone(completedCharacter);
    },

    async rollAbilityScores(characterId): Promise<AbilityRolls> {
      const character = getSheet(characterId);
      if (character.status !== 'draft') {
        throw new ApiError(
          createProblem(
            409,
            '/problems/conflict',
            'Conflict',
            'Ability scores can only be rolled during character creation.',
            `/characters/${characterId}/creation/abilities/roll`,
          ),
        );
      }
      const rolls = Array.from({ length: 6 }, (_, index) =>
        createCharacterRoll(
          character,
          '4d6kh3',
          { type: 'abilityScore', ref: null },
          'private',
          index * 4,
        ),
      );
      state.rolledAbilityScores.set(
        characterId,
        rolls.map((roll) => roll.total),
      );
      return { rolls: clone(rolls) };
    },

    async adjustHitPoints(characterId, input: HitPointsAdjustmentInput) {
      const instance = `/characters/${characterId}/hit-points`;
      const character = getActiveSheet(characterId, instance);
      let amount: number;
      const rolls: RollResult[] = [];
      if (input.method === 'amount') {
        amount = input.amount;
      } else {
        const roll = createCharacterRoll(character, input.dice, { type: 'hitPoints', ref: null });
        amount = roll.total;
        rolls.push(roll);
      }

      if (input.kind === 'damage') {
        character.hitPoints.current = Math.max(0, character.hitPoints.current - amount);
      } else if (input.kind === 'healing') {
        character.hitPoints.current = Math.min(
          character.hitPoints.max,
          character.hitPoints.current + amount,
        );
      } else {
        character.hitPoints.temporary = Math.max(character.hitPoints.temporary, amount);
      }
      updateTimestamp(character);
      return createActionResult(character, rolls);
    },

    async takeRest(characterId, input: RestInput) {
      const instance = `/characters/${characterId}/rest`;
      const character = getActiveSheet(characterId, instance);
      if (input.type === 'long') {
        character.hitPoints = {
          ...character.hitPoints,
          current: character.hitPoints.max,
          temporary: 0,
        };
        character.hitDice = {
          ...character.hitDice!,
          remaining: Math.min(
            character.hitDice!.total,
            character.hitDice!.remaining + Math.max(1, Math.floor(character.hitDice!.total / 2)),
          ),
        };
        character.deathSaves = { successes: 0, failures: 0 };
        if (character.spellcasting !== null) {
          character.spellcasting.slots = character.spellcasting.slots.map((slot) => ({
            ...slot,
            used: 0,
          }));
        }
      } else {
        const hitDiceToSpend = input.hitDiceToSpend ?? 0;
        if (hitDiceToSpend < 0 || hitDiceToSpend > character.hitDice!.remaining) {
          throw new ApiError(
            createProblem(
              400,
              '/problems/validation-error',
              'Bad Request',
              'The number of hit dice to spend is invalid.',
              instance,
              [{ field: 'hitDiceToSpend', code: 'out_of_range' }],
            ),
          );
        }
        character.hitDice!.remaining -= hitDiceToSpend;
        character.hitPoints.current = Math.min(
          character.hitPoints.max,
          character.hitPoints.current + hitDiceToSpend * 6,
        );
      }
      updateTimestamp(character);
      return createActionResult(character);
    },

    async updateResources(characterId, input: UpdateResourcesInput) {
      const character = getActiveSheet(characterId, `/characters/${characterId}/resources`);
      if (input.hitDiceRemaining !== undefined) {
        if (
          input.hitDiceRemaining < 0 ||
          input.hitDiceRemaining > (character.hitDice?.total ?? 0)
        ) {
          throw new ApiError(
            createProblem(
              400,
              '/problems/validation-error',
              'Bad Request',
              'The remaining hit dice count is invalid.',
              `/characters/${characterId}/resources`,
              [{ field: 'hitDiceRemaining', code: 'out_of_range' }],
            ),
          );
        }
        if (character.hitDice !== null) {
          character.hitDice.remaining = input.hitDiceRemaining;
        }
      }
      if (input.spellSlotsUsed !== undefined) {
        if (character.spellcasting === null) {
          throw new ApiError(
            createProblem(
              409,
              '/problems/conflict',
              'Conflict',
              'The character does not have spell slots.',
              `/characters/${characterId}/resources`,
            ),
          );
        }
        for (const usage of input.spellSlotsUsed) {
          const slot = character.spellcasting.slots.find((item) => item.level === usage.level);
          if (slot === undefined || usage.used < 0 || usage.used > slot.max) {
            throw new ApiError(
              createProblem(
                400,
                '/problems/validation-error',
                'Bad Request',
                'The spell slot usage is invalid.',
                `/characters/${characterId}/resources`,
                [{ field: 'spellSlotsUsed', code: 'out_of_range' }],
              ),
            );
          }
          slot.used = usage.used;
        }
      }
      updateTimestamp(character);
      return clone(character);
    },

    async addInventoryItem(characterId, input: AddInventoryItemInput) {
      const character = getActiveSheet(characterId, `/characters/${characterId}/inventory`);
      const entry =
        input.source === 'srd'
          ? {
              id: createId(state),
              item: createRuleRef(input.itemId, input.itemId),
              customName: null,
              quantity: input.quantity,
              equipped: false,
              weight: 0,
            }
          : {
              id: createId(state),
              item: null,
              customName: input.customName,
              quantity: input.quantity,
              equipped: false,
              weight: 0,
            };
      character.inventory.push(entry);
      updateTimestamp(character);
      return clone(character);
    },

    async updateInventoryItem(characterId, entryId: Id, input: UpdateInventoryItemInput) {
      const character = getActiveSheet(characterId, `/characters/${characterId}/inventory`);
      const entry = character.inventory.find((item) => item.id === entryId);
      if (entry === undefined) {
        throw notFound(characterId, `/characters/${characterId}/inventory/${entryId}`);
      }
      if (input.quantity !== undefined) {
        entry.quantity = input.quantity;
      }
      if (input.equipped !== undefined) {
        entry.equipped = input.equipped;
      }
      updateTimestamp(character);
      return clone(character);
    },

    async removeInventoryItem(characterId, entryId: Id): Promise<void> {
      const character = getActiveSheet(characterId, `/characters/${characterId}/inventory`);
      const index = character.inventory.findIndex((item) => item.id === entryId);
      if (index < 0) {
        throw notFound(characterId, `/characters/${characterId}/inventory/${entryId}`);
      }
      character.inventory.splice(index, 1);
      updateTimestamp(character);
    },

    async setCurrency(characterId, input: CurrencyInput) {
      const character = getActiveSheet(characterId, `/characters/${characterId}/currency`);
      character.currency = clone(input);
      updateTimestamp(character);
      return clone(character);
    },

    async rollCheck(characterId, input: CheckInput): Promise<RollResult> {
      const character = getActiveSheet(characterId, `/characters/${characterId}/checks`);
      const type = input.type === 'death' ? 'death' : input.type;
      const ref = input.type === 'death' ? null : input.key;
      const abilityCode =
        input.type === 'death'
          ? undefined
          : input.type === 'skill'
            ? SKILL_ABILITIES[input.key]
            : input.key;
      const modifier =
        abilityCode !== undefined && isAbilityCode(abilityCode)
          ? (character.abilities?.[abilityCode]?.modifier ?? 0)
          : 0;
      return createCharacterRoll(
        character,
        `1d20${modifier < 0 ? modifier : `+${modifier}`}`,
        { type, ref },
        input.visibility ?? 'public',
      );
    },

    async getLevelUpOptions(characterId): Promise<LevelUpOptions> {
      const character = getActiveSheet(characterId, `/characters/${characterId}/level-up/options`);
      if (character.level >= 20) {
        throw new ApiError(
          createProblem(
            409,
            '/problems/conflict',
            'Conflict',
            'The character is already at the maximum level.',
            `/characters/${characterId}/level-up/options`,
          ),
        );
      }
      const toLevel = character.level + 1;
      return {
        fromLevel: character.level,
        toLevel,
        hitPoints: { die: 'd10', average: 6 },
        grantedFeatures: [],
        groups: [],
        abilityIncrease: toLevel % 4 === 0 ? { points: 2, maxPerAbility: 2, cap: 20 } : null,
      };
    },

    async levelUp(characterId, input: LevelUpInput) {
      const character = getActiveSheet(characterId, `/characters/${characterId}/level-up`);
      if (character.level >= 20) {
        throw new ApiError(
          createProblem(
            409,
            '/problems/conflict',
            'Conflict',
            'The character is already at the maximum level.',
            `/characters/${characterId}/level-up`,
          ),
        );
      }

      const rolls: RollResult[] = [];
      let hitPointGain = 6;
      if (input.hitPointMethod === 'roll') {
        const roll = createCharacterRoll(character, '1d10', { type: 'hitPoints', ref: null });
        hitPointGain = roll.total;
        rolls.push(roll);
      }
      character.level += 1;
      if (character.abilities !== null && input.abilityIncreases !== undefined) {
        const increases = input.abilityIncreases;
        const scores = {
          str: character.abilities.str.score + (increases.str ?? 0),
          dex: character.abilities.dex.score + (increases.dex ?? 0),
          con: character.abilities.con.score + (increases.con ?? 0),
          int: character.abilities.int.score + (increases.int ?? 0),
          wis: character.abilities.wis.score + (increases.wis ?? 0),
          cha: character.abilities.cha.score + (increases.cha ?? 0),
        };
        character.abilities = abilityScores(scores);
      }
      character.hitPoints = {
        ...character.hitPoints,
        max: character.hitPoints.max + hitPointGain,
        current: character.hitPoints.current + hitPointGain,
      };
      character.hitDice = {
        ...character.hitDice!,
        total: character.level,
        remaining: Math.min(character.level, character.hitDice!.remaining + 1),
      };
      updateTimestamp(character);
      return createActionResult(character, rolls);
    },

    async exportCharacterSheet(characterId): Promise<Blob> {
      return new Blob([JSON.stringify(getSheet(characterId), null, 2)], {
        type: 'application/json',
      });
    },
  };
}
