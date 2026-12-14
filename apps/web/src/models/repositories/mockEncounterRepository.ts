import type { Cell, CreatureTokenGm, Encounter, EncounterCreatureInput, Id } from '../api/schema';
import type { EncounterRepository } from './EncounterRepository';
import { clone, mockApiError } from './mockApi';
import { createMockRollResult } from './mockDice';
import { MOCK_MONSTERS } from './mockMonsters';
import {
  createMockTableState,
  mockEncounterDifficulty,
  nextTableId,
  type MockCampaignTable,
  type MockTableState,
} from './mockTableState';

function now(): string {
  return new Date().toISOString();
}

function findEncounter(state: MockTableState, encounterId: string, instance: string) {
  for (const table of state.tables.values()) {
    const encounter = table.encounters.find(({ id }) => id === encounterId);
    if (encounter !== undefined) {
      if (table.viewerRole !== 'gm') {
        break;
      }
      return { table, encounter };
    }
  }
  throw mockApiError(404, 'The requested encounter was not found.', instance);
}

function gmTable(state: MockTableState, campaignId: string, instance: string): MockCampaignTable {
  const table = state.tables.get(campaignId);
  if (table === undefined) {
    throw mockApiError(404, 'The requested campaign was not found.', instance);
  }
  if (table.viewerRole !== 'gm') {
    throw mockApiError(403, 'Only the game master can do this.', instance);
  }
  return table;
}

function checkName(name: string | undefined, instance: string): string | undefined {
  if (name === undefined) {
    return undefined;
  }
  const trimmed = name.trim();
  if (trimmed === '') {
    throw mockApiError(400, 'The name is required.', instance, [
      { field: 'name', code: 'required' },
    ]);
  }
  if ([...trimmed].length > 60) {
    throw mockApiError(400, 'The name is too long.', instance, [
      { field: 'name', code: 'too_long', params: { max: 60 } },
    ]);
  }
  return trimmed;
}

function toCreatures(inputs: readonly EncounterCreatureInput[], instance: string) {
  return inputs.map((input) => {
    const monster = MOCK_MONSTERS.find(({ id }) => id === input.monsterId);
    if (monster === undefined) {
      throw mockApiError(404, 'The requested monster was not found.', instance);
    }
    if (input.count < 1 || input.count > 20) {
      throw mockApiError(400, 'The count is out of range.', instance, [
        { field: 'creatures', code: 'out_of_range', params: { min: 1, max: 20 } },
      ]);
    }
    if (input.cells !== undefined && input.cells !== null && input.cells.length !== input.count) {
      throw mockApiError(400, 'Planned cells do not match the count.', instance, [
        { field: 'creatures', code: 'cells_count_mismatch' },
      ]);
    }
    return {
      monster: { id: monster.id, name: monster.name },
      count: input.count,
      displayName: input.displayName ?? null,
      hidden: input.hidden ?? false,
      cells: input.cells ?? null,
    };
  });
}

function difficultyOf(
  table: MockCampaignTable,
  creatures: Encounter['creatures'],
  partyLevels: number[] | null,
) {
  return mockEncounterDifficulty(
    creatures.map(({ monster, count }) => ({
      xp: MOCK_MONSTERS.find(({ id }) => id === monster.id)?.xp ?? 0,
      count,
    })),
    partyLevels ?? table.partyLevels,
  );
}

function freeCells(table: MockCampaignTable, wanted: number): Cell[] {
  const map = table.map;
  if (map === null) {
    return [];
  }
  const taken = new Set(map.tokens.map(({ cell }) => `${cell.col}:${cell.row}`));
  const cells: Cell[] = [];
  for (let row = 0; row < map.grid.rows && cells.length < wanted; row += 1) {
    for (let col = map.grid.cols - 1; col >= 0 && cells.length < wanted; col -= 1) {
      if (!taken.has(`${col}:${row}`)) {
        cells.push({ col, row });
      }
    }
  }
  return cells;
}

export function createMockEncounterRepository(
  state: MockTableState = createMockTableState(),
): EncounterRepository {
  return {
    async list(campaignId) {
      const table = gmTable(state, campaignId, `/campaigns/${campaignId}/encounters`);
      return { items: clone(table.encounters), nextCursor: null };
    },

    async create(campaignId, input) {
      const instance = `/campaigns/${campaignId}/encounters`;
      const table = gmTable(state, campaignId, instance);
      const name = checkName(input.name, instance) ?? '';
      const creatures = toCreatures(input.creatures, instance);
      const partyLevels = input.partyLevels ?? null;
      const encounter: Encounter = {
        id: nextTableId(state),
        name,
        mapId: input.mapId ?? null,
        creatures,
        partyLevels,
        difficulty: difficultyOf(table, creatures, partyLevels),
        placedAt: null,
      };
      table.encounters.unshift(encounter);
      return clone(encounter);
    },

    async get(encounterId) {
      return clone(findEncounter(state, encounterId, `/encounters/${encounterId}`).encounter);
    },

    async update(encounterId, input) {
      const instance = `/encounters/${encounterId}`;
      const { table, encounter } = findEncounter(state, encounterId, instance);
      const name = checkName(input.name, instance);
      if (name !== undefined) {
        encounter.name = name;
      }
      if (input.creatures !== undefined) {
        encounter.creatures = toCreatures(input.creatures, instance);
      }
      if (input.partyLevels !== undefined) {
        encounter.partyLevels = input.partyLevels;
      }
      if (input.mapId !== undefined) {
        encounter.mapId = input.mapId;
      }
      encounter.difficulty = difficultyOf(table, encounter.creatures, encounter.partyLevels);
      return clone(encounter);
    },

    async remove(encounterId) {
      const { table } = findEncounter(state, encounterId, `/encounters/${encounterId}`);
      table.encounters = table.encounters.filter(({ id }) => id !== encounterId);
    },

    async place(encounterId, input) {
      const instance = `/encounters/${encounterId}/place`;
      const { table, encounter } = findEncounter(state, encounterId, instance);
      const mapId = input.mapId ?? encounter.mapId;
      if (mapId === null) {
        throw mockApiError(400, 'The encounter has no map.', instance, [
          { field: 'mapId', code: 'encounter_without_map' },
        ]);
      }
      const map = table.map;
      if (map === null || map.id !== mapId) {
        throw mockApiError(404, 'The requested map was not found.', instance);
      }
      const total = encounter.creatures.reduce((sum, { count }) => sum + count, 0);
      const spare = freeCells(table, total);
      const taken = new Set(map.tokens.map(({ cell }) => `${cell.col}:${cell.row}`));
      let spareIndex = 0;
      const tokens: CreatureTokenGm[] = [];
      for (const creature of encounter.creatures) {
        const monster = MOCK_MONSTERS.find(({ id }) => id === creature.monster.id);
        if (monster === undefined) {
          continue;
        }
        for (let index = 0; index < creature.count; index += 1) {
          const planned = creature.cells?.[index];
          if (planned !== undefined && taken.has(`${planned.col}:${planned.row}`)) {
            throw mockApiError(409, 'A planned cell is occupied.', instance, [
              { field: 'cells', code: 'cell_occupied' },
            ]);
          }
          const cell = planned ?? spare[spareIndex++];
          if (cell === undefined) {
            throw mockApiError(409, 'The map has no free cell left.', instance, [
              { field: 'cells', code: 'cell_occupied' },
            ]);
          }
          const hitPoints =
            input.hitPointMethod === 'roll'
              ? createMockRollResult(monster.hitDice, { seed: tokens.length }).total
              : monster.hitPointsAverage;
          const name = creature.displayName ?? monster.name;
          tokens.push({
            kind: 'creature',
            id: nextTableId(state) as Id,
            cell,
            layer: 'tokens',
            monster: { id: monster.id, name: monster.name },
            displayName: creature.count > 1 ? `${name} ${index + 1}` : name,
            hitPoints: { current: hitPoints, max: hitPoints, temporary: 0 },
            effects: [],
            hidden: creature.hidden,
          });
          taken.add(`${cell.col}:${cell.row}`);
        }
      }
      map.tokens.push(...tokens);
      encounter.placedAt = now();
      encounter.mapId = mapId;
      return { tokens: clone(tokens) };
    },
  };
}
