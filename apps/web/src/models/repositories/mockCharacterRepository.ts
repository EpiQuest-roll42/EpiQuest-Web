import type {
  AbilityAssignmentInput,
  AbilityRolls,
  ActiveEffect,
  AddEffectInput,
  AddInventoryItemInput,
  CharacterActionResult,
  CharacterGmView,
  CharacterOwnerView,
  CharacterRef,
  CharacterSheetView,
  CharacterSummaryPage,
  CharacterView,
  CheckInput,
  CreationOptions,
  CreationStep,
  CurrencyInput,
  HitPoints,
  HitPointsAdjustmentInput,
  Id,
  LevelUpInput,
  LevelUpOptions,
  ParameterEffectId,
  RestInput,
  RollResult,
  UpdateCharacterInput,
  UpdateCreationInput,
  UpdateInventoryItemInput,
  UpdateResourcesInput,
  UserPublic,
} from '../api/schema';
import type { ApiError } from './ApiError';
import { clone, mockApiError, paginate } from './mockApi';
import type { CharacterRepository } from './CharacterRepository';
import {
  POINT_BUY_BUDGET,
  POINT_BUY_COSTS,
  MOCK_MAX_LEVEL,
  STANDARD_ARRAY,
  abilityAssignmentError,
  armorClassFor,
  buildAbilityScores,
  classFeaturesAt,
  creationGroups,
  creationProgress,
  deriveSheet,
  isAbilityCode,
  keepValidChoices,
  levelUpGroups,
  levelUpHitDieAverage,
  type MockCharacterBuild,
  type MockChoices,
} from './mockCharacterBuild';
import { createMockRollResult } from './mockDice';
import {
  MOCK_DEMO_CAMPAIGN_CHARACTERS,
  MOCK_DEMO_CAMPAIGN_NAMES,
  MOCK_DEMO_CHARACTER,
  MOCK_DEMO_CREATED_AT,
  MOCK_DEMO_DRAFT_CHARACTER,
  MOCK_DEMO_GAME_MASTER_PARTY,
  MOCK_DEMO_IDS,
  MOCK_DEMO_UPDATED_AT,
} from './mockDemoData';
import { MOCK_USER } from './mockUserState';

const OWNER: UserPublic = {
  id: MOCK_USER.id,
  username: MOCK_USER.username,
};

interface StoredCharacter {
  sheet: CharacterOwnerView;
  build: MockCharacterBuild;
}

interface MockCharacterState {
  characters: Map<string, StoredCharacter>;
  rolledAbilityScores: Map<string, number[]>;
  nextId: number;
}

interface DemoCharacter {
  id: Id;
  name: string;
  level: number;
  owner: UserPublic;
  campaign: { id: Id; name: string } | null;
  baseAbilities: AbilityAssignmentInput | null;
  choices: MockChoices;
  isDraft?: boolean;
}

const GUARDIAN_CHOICES: MockChoices = {
  species: ['mock-human'],
  'mock-human-language': ['runic'],
  class: ['mock-guardian'],
  background: ['mock-traveler'],
  'mock-traveler-languages': ['sylvan', 'tidal'],
  'mock-guardian-skills': ['athletics', 'perception'],
  'mock-guardian-armor': ['chain-coat'],
  'mock-guardian-weapons': ['blade-and-shield'],
};

function demoCharacters(): DemoCharacter[] {
  const [solo, longName] = MOCK_DEMO_CAMPAIGN_CHARACTERS.filter(
    ({ character }) => character.id !== MOCK_DEMO_CHARACTER.id,
  );
  const [arwen, borin] = MOCK_DEMO_GAME_MASTER_PARTY;
  const characters: DemoCharacter[] = [
    {
      id: MOCK_DEMO_CHARACTER.id,
      name: MOCK_DEMO_CHARACTER.name,
      level: MOCK_DEMO_CHARACTER.level,
      owner: OWNER,
      campaign: { id: MOCK_DEMO_IDS.playerCampaign, name: MOCK_DEMO_CAMPAIGN_NAMES.player },
      baseAbilities: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
      choices: GUARDIAN_CHOICES,
    },
  ];
  if (solo !== undefined) {
    characters.push({
      id: solo.character.id,
      name: solo.character.name,
      level: solo.character.level,
      owner: OWNER,
      campaign: solo.campaign,
      baseAbilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
      choices: {
        species: ['mock-tidekin'],
        'mock-tidekin-abilities': ['int', 'con'],
        class: ['mock-weaver'],
        background: ['mock-traveler'],
        'mock-traveler-languages': ['runic', 'deep'],
        'mock-weaver-skills': ['arcana', 'investigation'],
        'mock-weaver-weapon': ['staff'],
        'mock-weaver-focus': ['focus-stone'],
        'mock-weaver-pack': ['scholar-pack'],
        'mock-weaver-cantrips': ['mock-lumen', 'mock-spark', 'mock-phantom-hand'],
        'mock-weaver-spells': ['mock-frost-dart', 'mock-mist-shield'],
      },
    });
  }
  if (longName !== undefined) {
    characters.push({
      id: longName.character.id,
      name: longName.character.name,
      level: longName.character.level,
      owner: OWNER,
      campaign: longName.campaign,
      baseAbilities: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
      choices: GUARDIAN_CHOICES,
    });
  }
  const gameMasterCampaign = {
    id: MOCK_DEMO_IDS.gameMasterCampaign,
    name: MOCK_DEMO_CAMPAIGN_NAMES.gameMaster,
  };
  if (arwen !== undefined) {
    characters.push({
      id: arwen.character.id,
      name: arwen.character.name,
      level: arwen.character.level,
      owner: arwen.owner,
      campaign: gameMasterCampaign,
      baseAbilities: { str: 12, dex: 15, con: 13, int: 8, wis: 14, cha: 10 },
      choices: {
        species: ['mock-sylvan'],
        class: ['mock-pathfinder'],
        background: ['mock-traveler'],
        'mock-traveler-languages': ['runic', 'tidal'],
        'mock-pathfinder-skills': ['perception', 'stealth', 'nature'],
        'mock-pathfinder-armor': ['leather'],
        'mock-pathfinder-weapons': ['two-shortblades'],
        'mock-pathfinder-pack': ['trail-pack'],
        'mock-pathfinder-spells': ['mock-mending-light', 'mock-aura-sense'],
      },
    });
  }
  if (borin !== undefined) {
    characters.push({
      id: borin.character.id,
      name: borin.character.name,
      level: borin.character.level,
      owner: borin.owner,
      campaign: gameMasterCampaign,
      baseAbilities: { str: 14, dex: 8, con: 13, int: 10, wis: 15, cha: 12 },
      choices: {
        species: ['mock-stoneborn'],
        class: ['mock-cantor'],
        background: ['mock-traveler'],
        'mock-traveler-languages': ['sylvan', 'deep'],
        'mock-cantor-skills': ['medicine', 'persuasion'],
        'mock-cantor-weapon': ['mace'],
        'mock-cantor-armor': ['brigandine'],
        'mock-cantor-cantrips': ['mock-lumen', 'mock-blessed-ember'],
        'mock-cantor-spells': ['mock-mending-light', 'mock-path-blessing', 'mock-aura-sense'],
      },
    });
  }
  characters.push({
    id: MOCK_DEMO_DRAFT_CHARACTER.id,
    name: MOCK_DEMO_DRAFT_CHARACTER.name,
    level: MOCK_DEMO_DRAFT_CHARACTER.level,
    owner: OWNER,
    campaign: null,
    baseAbilities: null,
    choices: { species: ['mock-sylvan'], class: ['mock-weaver'] },
    isDraft: true,
  });
  return characters;
}

function createDemoCharacter(demo: DemoCharacter): StoredCharacter {
  const build: MockCharacterBuild = {
    characterId: demo.id,
    level: demo.level,
    abilityMethod: demo.baseAbilities === null ? null : 'standardArray',
    baseAbilities: demo.baseAbilities,
    choices: keepValidChoices(demo.choices, demo.level),
  };
  const sheet = createSheet(demo.id, demo.name, build);
  if (demo.isDraft !== true) {
    sheet.status = 'active';
    delete sheet.creation;
  }
  sheet.owner = demo.owner;
  sheet.campaign = demo.campaign;
  sheet.createdAt = MOCK_DEMO_CREATED_AT;
  sheet.updatedAt = MOCK_DEMO_UPDATED_AT;
  sheet.currency = { cp: 12, sp: 30, ep: 0, gp: 18, pp: 0 };
  return { sheet, build };
}

function createState(): MockCharacterState {
  const characters = demoCharacters().map(createDemoCharacter);
  const mira = characters.find(({ sheet }) => sheet.id === MOCK_DEMO_CHARACTER.id);
  if (mira !== undefined && mira.sheet.hitPoints !== null) {
    mira.sheet.notes = 'À la recherche des anciennes routes des Brumes du Nord.';
    mira.sheet.hitPoints = { ...mira.sheet.hitPoints, current: mira.sheet.hitPoints.max - 7 };
    mira.sheet.hitDice = { die: 'd10', total: 3, remaining: 2 };
    const effects: ActiveEffect[] = [
      {
        id: '00000000-0000-4000-8700-000000000001',
        effect: {
          type: 'free',
          name: 'Bénédiction du phare',
          description: '+1 aux jets de sauvegarde.',
          trigger: 'none',
          durationRounds: 10,
        },
        source: null,
        remainingRounds: 8,
        hiddenFromPlayers: false,
      },
      {
        id: '00000000-0000-4000-8700-000000000002',
        effect: {
          type: 'free',
          name: 'Malédiction latente',
          description: 'Se déclenchera au prochain coucher du soleil.',
          trigger: 'none',
        },
        source: null,
        remainingRounds: null,
        hiddenFromPlayers: true,
      },
    ];
    Object.assign(mira.sheet, { effects });
  }
  const tobin = characters.find(({ sheet }) => sheet.name === 'Tobin');
  const tobinSlot = tobin?.sheet.spellcasting?.slots[0];
  if (tobinSlot !== undefined) {
    tobinSlot.used = 1;
  }
  const arwen = characters.find(({ sheet }) => sheet.id === MOCK_DEMO_IDS.arwen);
  if (arwen !== undefined && arwen.sheet.hitPoints !== null) {
    arwen.sheet.hitPoints = { ...arwen.sheet.hitPoints, current: 24 };
    arwen.sheet.notes = 'Notes privées de Lysandre.';
  }
  return {
    characters: new Map(characters.map((character) => [character.sheet.id, character])),
    rolledAbilityScores: new Map(),
    nextId: 22,
  };
}

function createId(state: MockCharacterState): string {
  const id = `00000000-0000-4000-8000-${String(state.nextId).padStart(12, '0')}`;
  state.nextId += 1;
  return id;
}

function createSheet(id: string, name: string, build: MockCharacterBuild): CharacterOwnerView {
  const now = new Date().toISOString();
  return {
    view: 'owner',
    id,
    name,
    status: 'draft',
    level: build.level,
    owner: OWNER,
    subclass: null,
    deathSaves: { successes: 0, failures: 0 },
    currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    effects: [],
    campaign: null,
    creation: { abilityMethod: build.abilityMethod, ...creationProgress(build) },
    rulesetVersion: 'mock-ruleset',
    createdAt: now,
    updatedAt: now,
    notes: '',
    ...deriveSheet(build),
  };
}

function notFound(characterId: string, instance = `/characters/${characterId}`): ApiError {
  return mockApiError(404, 'The requested character was not found.', instance);
}

function getStored(state: MockCharacterState, characterId: string): StoredCharacter {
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

function isOwnedByUser(character: CharacterOwnerView): boolean {
  return character.owner.id === OWNER.id;
}

function project(character: CharacterOwnerView): CharacterView {
  if (isOwnedByUser(character)) {
    return {
      ...clone(character),
      effects: clone(character.effects.filter(({ hiddenFromPlayers }) => !hiddenFromPlayers)),
    };
  }
  if (character.campaign?.id === MOCK_DEMO_IDS.gameMasterCampaign) {
    const sheet: CharacterGmView = { ...clone(character), view: 'gm' };
    Reflect.deleteProperty(sheet, 'notes');
    return sheet;
  }
  if (character.hitPoints === null || character.species === null || character.class === null) {
    throw notFound(character.id);
  }
  return {
    view: 'party',
    id: character.id,
    name: character.name,
    owner: clone(character.owner),
    level: character.level,
    species: clone(character.species),
    class: clone(character.class),
    hitPoints: clone(character.hitPoints),
    conditions: character.effects
      .filter(({ hiddenFromPlayers }) => !hiddenFromPlayers)
      .map(({ effect }) => ({
        name: effect.type === 'free' ? effect.name : effect.type,
        condition: null,
      })),
  };
}

function projectSheet(character: CharacterOwnerView): CharacterSheetView {
  const view = project(character);
  if (view.view === 'party') {
    throw mockApiError(
      403,
      'Only the owner or the game master can change this character.',
      `/characters/${character.id}`,
    );
  }
  return view;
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

function signed(value: number): string {
  return value < 0 ? `${value}` : `+${value}`;
}

function updateTimestamp(character: CharacterOwnerView): void {
  character.updatedAt = new Date().toISOString();
}

function refreshDerived(stored: StoredCharacter): void {
  const { sheet, build } = stored;
  Object.assign(sheet, deriveSheet(build));
  sheet.level = build.level;
  if (sheet.creation !== undefined) {
    sheet.creation = { abilityMethod: build.abilityMethod, ...creationProgress(build) };
  }
}

function createCreationOptions(
  stored: StoredCharacter,
  step: CreationStep,
  rolledValues: number[] | undefined,
): CreationOptions {
  return {
    step,
    groups: creationGroups(step, stored.build.choices, stored.build.level),
    ...(step === 'abilities'
      ? {
          abilities: {
            methods: ['pointBuy', 'standardArray', 'roll'],
            pointBuyBudget: POINT_BUY_BUDGET,
            pointBuyCosts: [...POINT_BUY_COSTS],
            standardArray: [...STANDARD_ARRAY],
            rolledValues: rolledValues ?? null,
          },
        }
      : {}),
  };
}

function findChoiceGroup(stored: StoredCharacter, groupId: string) {
  const steps: CreationStep[] = [
    'species',
    'class',
    'background',
    'proficiencies',
    'equipment',
    'spells',
  ];
  return steps
    .flatMap((step) => creationGroups(step, stored.build.choices, stored.build.level))
    .find(({ id }) => id === groupId);
}

function levelUpOptions(
  stored: StoredCharacter,
  character: ActiveCharacter,
  instance: string,
): LevelUpOptions {
  if (character.level >= MOCK_MAX_LEVEL) {
    throw mockApiError(409, 'The character is already at the maximum level.', instance, [
      { field: 'level', code: 'level_max_reached' },
    ]);
  }
  const toLevel = character.level + 1;
  const average = levelUpHitDieAverage(character.hitDice.die);
  if (average === null) {
    throw mockApiError(409, 'The hit die of the character is unknown.', instance);
  }
  return {
    fromLevel: character.level,
    toLevel,
    hitPoints: { die: character.hitDice.die, average },
    grantedFeatures: classFeaturesAt(stored.build.choices, toLevel),
    groups: levelUpGroups(stored.build.choices, toLevel),
    abilityIncrease: toLevel % 4 === 0 ? { points: 2, maxPerAbility: 2, cap: 20 } : null,
  };
}

export interface MockCharacterRepository extends CharacterRepository {
  assignCampaign(characterId: Id, campaign: { id: Id; name: string } | null): void;
  syncFromTable(characterId: Id, live: { hitPoints: HitPoints; effects: ActiveEffect[] }): void;
  setCombatLookup(isInCombat: (characterId: Id) => boolean): void;
}

export function createMockCharacterRepository(): MockCharacterRepository {
  const state = createState();
  let isInCombat: (characterId: Id) => boolean = () => false;

  function getSheet(characterId: string): CharacterOwnerView {
    return getStored(state, characterId).sheet;
  }

  function getActiveSheet(characterId: string, instance: string): ActiveCharacter {
    const character = getSheet(characterId);
    if (!isActiveCharacter(character)) {
      throw mockApiError(
        409,
        'The character must be finalized before performing this action.',
        instance,
      );
    }
    return character;
  }

  function getDraft(characterId: string, instance: string): StoredCharacter {
    const stored = getStored(state, characterId);
    if (stored.sheet.status !== 'draft' || stored.sheet.creation === undefined) {
      throw mockApiError(409, 'Only draft characters can be changed during creation.', instance, [
        { field: 'character', code: 'character_not_draft' },
      ]);
    }
    return stored;
  }

  function createActionResult(
    character: CharacterOwnerView,
    rolls: RollResult[] = [],
  ): CharacterActionResult {
    return { character: projectSheet(character), rolls: clone(rolls) };
  }

  return {
    assignCampaign(characterId, campaign) {
      const stored = state.characters.get(characterId);
      if (stored !== undefined) {
        stored.sheet.campaign = campaign === null ? null : { ...campaign };
      }
    },

    setCombatLookup(lookup) {
      isInCombat = lookup;
    },

    syncFromTable(characterId, live) {
      const stored = state.characters.get(characterId);
      if (stored === undefined || stored.sheet.hitPoints === null) {
        return;
      }
      stored.sheet = {
        ...stored.sheet,
        hitPoints: {
          ...stored.sheet.hitPoints,
          current: Math.min(stored.sheet.hitPoints.max, live.hitPoints.current),
          temporary: live.hitPoints.temporary,
        },
        effects: clone(live.effects),
      };
    },

    async list(params): Promise<CharacterSummaryPage> {
      const characters = [...state.characters.values()]
        .map(({ sheet }) => sheet)
        .filter(
          (character) =>
            isOwnedByUser(character) &&
            (params?.status === undefined || character.status === params.status),
        );
      return paginate(characters.map(toSummary), params, '/characters');
    },

    async create(input) {
      const id = createId(state);
      const build: MockCharacterBuild = {
        characterId: id,
        level: 1,
        abilityMethod: null,
        baseAbilities: null,
        choices: {},
      };
      const stored = { sheet: createSheet(id, input.name, build), build };
      state.characters.set(id, stored);
      return clone(stored.sheet);
    },

    async get(characterId): Promise<CharacterView> {
      return project(getSheet(characterId));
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
      const stored = getDraft(characterId, `/characters/${characterId}/creation/options`);
      return clone(createCreationOptions(stored, step, state.rolledAbilityScores.get(characterId)));
    },

    async updateCreation(characterId, input: UpdateCreationInput) {
      const instance = `/characters/${characterId}/creation`;
      const stored = getDraft(characterId, instance);
      const build: MockCharacterBuild = clone(stored.build);
      if (input.abilityMethod !== undefined && input.abilityMethod !== build.abilityMethod) {
        build.abilityMethod = input.abilityMethod;
        build.baseAbilities = null;
      }
      if (input.abilityAssignment !== undefined) {
        if (build.abilityMethod === null) {
          throw mockApiError(400, 'Choose an ability method first.', instance, [
            { field: 'abilityMethod', code: 'required' },
          ]);
        }
        const error = abilityAssignmentError(
          build.abilityMethod,
          input.abilityAssignment,
          state.rolledAbilityScores.get(characterId),
        );
        if (error !== null) {
          throw mockApiError(400, 'The ability scores are not allowed.', instance, [
            { field: 'abilityAssignment', code: error },
          ]);
        }
        build.baseAbilities = clone(input.abilityAssignment);
      }
      for (const selection of input.choices ?? []) {
        const group = findChoiceGroup({ sheet: stored.sheet, build }, selection.groupId);
        const field = `choices.${selection.groupId}`;
        if (
          group === undefined ||
          selection.optionIds.some((optionId) => !group.options.some(({ id }) => id === optionId))
        ) {
          throw mockApiError(400, 'This choice is not allowed.', instance, [
            { field, code: 'choice_not_allowed' },
          ]);
        }
        if (selection.optionIds.length > group.choose) {
          throw mockApiError(400, 'Too many options were chosen.', instance, [
            { field, code: 'too_many_choices' },
          ]);
        }
        build.choices = keepValidChoices(
          { ...build.choices, [selection.groupId]: [...new Set(selection.optionIds)] },
          build.level,
        );
      }
      stored.build = build;
      refreshDerived(stored);
      updateTimestamp(stored.sheet);
      return clone(stored.sheet);
    },

    async finalizeCreation(characterId) {
      const instance = `/characters/${characterId}/creation/finalize`;
      const stored = getStored(state, characterId);
      if (stored.sheet.status !== 'draft' || stored.sheet.creation === undefined) {
        throw mockApiError(409, 'The character has already been finalized.', instance, [
          { field: 'character', code: 'character_not_draft' },
        ]);
      }
      if (stored.sheet.creation.warnings.length > 0) {
        throw mockApiError(400, 'The character creation is not complete.', instance, [
          { field: 'creation', code: 'creation_incomplete' },
        ]);
      }
      stored.sheet.status = 'active';
      delete stored.sheet.creation;
      updateTimestamp(stored.sheet);
      return clone(stored.sheet);
    },

    async rollAbilityScores(characterId): Promise<AbilityRolls> {
      const stored = getDraft(characterId, `/characters/${characterId}/creation/ability-rolls`);
      const rolls = Array.from({ length: 6 }, (_, index) =>
        createCharacterRoll(
          stored.sheet,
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
      if (stored.build.abilityMethod === 'roll') {
        stored.build.baseAbilities = null;
        refreshDerived(stored);
      }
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
        const absorbed = Math.min(character.hitPoints.temporary, amount);
        character.hitPoints = {
          ...character.hitPoints,
          temporary: character.hitPoints.temporary - absorbed,
          current: Math.max(0, character.hitPoints.current - (amount - absorbed)),
        };
      } else if (input.kind === 'healing') {
        character.hitPoints = {
          ...character.hitPoints,
          current: Math.min(character.hitPoints.max, character.hitPoints.current + amount),
        };
      } else {
        character.hitPoints = {
          ...character.hitPoints,
          temporary: Math.max(character.hitPoints.temporary, amount),
        };
      }
      updateTimestamp(character);
      return createActionResult(character, rolls);
    },

    async takeRest(characterId, input: RestInput) {
      const instance = `/characters/${characterId}/rests`;
      const character = getActiveSheet(characterId, instance);
      if (isInCombat(characterId)) {
        throw mockApiError(409, 'The character is in an active combat.', instance, [
          { field: 'character', code: 'character_in_combat' },
        ]);
      }
      const rolls: RollResult[] = [];
      if (input.type === 'long') {
        character.hitPoints = {
          ...character.hitPoints,
          current: character.hitPoints.max,
          temporary: 0,
        };
        character.hitDice = {
          ...character.hitDice,
          remaining: Math.min(
            character.hitDice.total,
            character.hitDice.remaining + Math.max(1, Math.floor(character.hitDice.total / 2)),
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
        if (hitDiceToSpend < 0 || hitDiceToSpend > character.hitDice.remaining) {
          throw mockApiError(400, 'The number of hit dice to spend is invalid.', instance, [
            { field: 'hitDiceToSpend', code: 'out_of_range' },
          ]);
        }
        if (hitDiceToSpend > 0) {
          const constitution = (character.abilities?.con.modifier ?? 0) * hitDiceToSpend;
          const roll = createCharacterRoll(
            character,
            `${hitDiceToSpend}${character.hitDice.die}${constitution === 0 ? '' : signed(constitution)}`,
            { type: 'healing', ref: null },
          );
          rolls.push(roll);
          character.hitDice = {
            ...character.hitDice,
            remaining: character.hitDice.remaining - hitDiceToSpend,
          };
          character.hitPoints = {
            ...character.hitPoints,
            current: Math.min(
              character.hitPoints.max,
              character.hitPoints.current + Math.max(0, roll.total),
            ),
          };
        }
      }
      updateTimestamp(character);
      return createActionResult(character, rolls);
    },

    async updateResources(characterId, input: UpdateResourcesInput) {
      const character = getActiveSheet(characterId, `/characters/${characterId}/resources`);
      if (input.hitDiceRemaining !== undefined) {
        if (input.hitDiceRemaining < 0 || input.hitDiceRemaining > character.hitDice.total) {
          throw mockApiError(
            400,
            'The remaining hit dice count is invalid.',
            `/characters/${characterId}/resources`,
            [{ field: 'hitDiceRemaining', code: 'out_of_range' }],
          );
        }
        character.hitDice.remaining = input.hitDiceRemaining;
      }
      if (input.spellSlotsUsed !== undefined) {
        if (character.spellcasting === null) {
          throw mockApiError(
            409,
            'The character does not have spell slots.',
            `/characters/${characterId}/resources`,
          );
        }
        for (const usage of input.spellSlotsUsed) {
          const slot = character.spellcasting.slots.find((item) => item.level === usage.level);
          if (slot === undefined || usage.used < 0 || usage.used > slot.max) {
            throw mockApiError(
              400,
              'The spell slot usage is invalid.',
              `/characters/${characterId}/resources`,
              [{ field: 'spellSlotsUsed', code: 'out_of_range' }],
            );
          }
          slot.used = usage.used;
        }
      }
      updateTimestamp(character);
      return projectSheet(character);
    },

    async addInventoryItem(characterId, input: AddInventoryItemInput) {
      const character = getActiveSheet(characterId, `/characters/${characterId}/inventory`);
      const entry =
        input.source === 'srd'
          ? {
              id: createId(state),
              item: { id: input.itemId, name: input.itemId },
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
      return projectSheet(character);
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
        if (character.abilities !== null) {
          character.armorClass = armorClassFor(character.abilities, character.inventory);
        }
      }
      updateTimestamp(character);
      return projectSheet(character);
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
      return projectSheet(character);
    },

    async rollCheck(characterId, input: CheckInput): Promise<RollResult> {
      const character = getActiveSheet(characterId, `/characters/${characterId}/checks`);
      if (input.type === 'death') {
        return createCharacterRoll(
          character,
          '1d20',
          { type: 'death', ref: null },
          input.visibility ?? 'public',
        );
      }
      let modifier = 0;
      if (input.type === 'skill') {
        modifier = character.skills.find(({ skill }) => skill.id === input.key)?.modifier ?? 0;
      } else if (input.type === 'save') {
        modifier =
          character.savingThrows.find(({ ability }) => ability === input.key)?.modifier ?? 0;
      } else if (isAbilityCode(input.key)) {
        modifier = character.abilities?.[input.key].modifier ?? 0;
      }
      return createCharacterRoll(
        character,
        `1d20${modifier === 0 ? '' : signed(modifier)}`,
        { type: input.type, ref: input.key },
        input.visibility ?? 'public',
      );
    },

    async getLevelUpOptions(characterId): Promise<LevelUpOptions> {
      const instance = `/characters/${characterId}/level-up/options`;
      const character = getActiveSheet(characterId, instance);
      return levelUpOptions(getStored(state, characterId), character, instance);
    },

    async levelUp(characterId, input: LevelUpInput) {
      const instance = `/characters/${characterId}/level-up`;
      const character = getActiveSheet(characterId, instance);
      const stored = getStored(state, characterId);
      if (!isOwnedByUser(character)) {
        throw mockApiError(403, 'Only the owner can level up this character.', instance);
      }
      const options = levelUpOptions(stored, character, instance);
      const invalid = (field: string, detail: string): never => {
        throw mockApiError(400, detail, instance, [{ field, code: 'invalid_value' }]);
      };

      const choices: Record<string, string[]> = Object.fromEntries(
        Object.entries(stored.build.choices).map(([groupId, ids]) => [groupId, [...ids]]),
      );
      for (const selection of input.choices ?? []) {
        const group = options.groups.find(({ id }) => id === selection.groupId);
        if (group === undefined) {
          invalid('choices', `The group ${selection.groupId} is not offered at this level.`);
        }
      }
      for (const group of options.groups) {
        const optionIds = input.choices?.find(({ groupId }) => groupId === group.id)?.optionIds;
        const picked = optionIds ?? group.chosen;
        const known = picked.every((optionId) => group.options.some(({ id }) => id === optionId));
        if (!known || new Set(picked).size !== Math.min(group.choose, group.options.length)) {
          invalid('choices', `The group ${group.id} needs ${group.choose} options.`);
        }
        choices[group.id] = [...picked];
      }

      const before = buildAbilityScores(stored.build);
      const increases = input.abilityIncreases ?? {};
      const added = Object.entries(increases);
      const rule = options.abilityIncrease;
      if (rule === null && added.length > 0) {
        invalid('abilityIncreases', 'This level gives no ability score increase.');
      }
      if (rule !== null) {
        const total = added.reduce((sum, [, points]) => sum + (points ?? 0), 0);
        const overCap = added.some(([ability, points]) => {
          const score = isAbilityCode(ability) ? (before?.[ability].score ?? 0) : 0;
          return (points ?? 0) > rule.maxPerAbility || score + (points ?? 0) > rule.cap;
        });
        if (total !== rule.points || overCap) {
          invalid('abilityIncreases', `Spend exactly ${rule.points} points within the cap.`);
        }
      }

      const rolls: RollResult[] = [];
      let dieValue = options.hitPoints.average;
      if (input.hitPointMethod === 'roll') {
        const roll = createCharacterRoll(character, `1${options.hitPoints.die}`, {
          type: 'hitPoints',
          ref: null,
        });
        dieValue = roll.total;
        rolls.push(roll);
      }

      const base = stored.build.baseAbilities;
      stored.build = {
        ...stored.build,
        level: options.toLevel,
        choices,
        baseAbilities:
          base === null
            ? null
            : {
                str: base.str + (increases.str ?? 0),
                dex: base.dex + (increases.dex ?? 0),
                con: base.con + (increases.con ?? 0),
                int: base.int + (increases.int ?? 0),
                wis: base.wis + (increases.wis ?? 0),
                cha: base.cha + (increases.cha ?? 0),
              },
      };
      const derived = deriveSheet(stored.build);
      const conBefore = before?.con.modifier ?? 0;
      const conAfter = derived.abilities?.con.modifier ?? conBefore;
      const gain = Math.max(1, dieValue + conAfter) + (conAfter - conBefore) * options.fromLevel;
      const usedSlots = new Map(
        (character.spellcasting?.slots ?? []).map(({ level, used }) => [level, used]),
      );
      Object.assign(character, {
        level: options.toLevel,
        abilities: derived.abilities,
        proficiencyBonus: derived.proficiencyBonus,
        initiative: derived.initiative,
        passivePerception: derived.passivePerception,
        savingThrows: derived.savingThrows,
        skills: derived.skills,
        features: derived.features,
        spellcasting:
          derived.spellcasting === null
            ? null
            : {
                ...derived.spellcasting,
                slots: derived.spellcasting.slots.map((slot) => ({
                  ...slot,
                  used: Math.min(slot.max, usedSlots.get(slot.level) ?? 0),
                })),
              },
        hitPoints: {
          ...character.hitPoints,
          max: character.hitPoints.max + gain,
          current: character.hitPoints.current + gain,
        },
        hitDice: {
          ...character.hitDice,
          total: options.toLevel,
          remaining: Math.min(options.toLevel, character.hitDice.remaining + 1),
        },
      });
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
