import { describe, expect, it } from 'vitest';
import type { Action } from '../models/api/schema';
import { createMockSrdRepository } from '../models/repositories/mockSrdRepository';
import {
  attackRange,
  buildTokenMenu,
  type TokenMenuActor,
  type TokenMenuTarget,
} from '../viewModels/tokenMenu';

async function colossusActions(): Promise<Action[]> {
  const monster = await createMockSrdRepository().getMonster('mock-hill-colossus');
  return monster.actions;
}

function actionNamed(actions: readonly Action[], name: string): Action {
  const action = actions.find((entry) => entry.name === name);
  if (action === undefined) throw new Error(`The colossus has no ${name}.`);
  return action;
}

const arwen: TokenMenuTarget = {
  tokenId: 'token-arwen',
  name: 'Arwen',
  kind: 'character',
  combatantId: 'combatant-arwen',
  hidden: false,
};

async function gorak(): Promise<TokenMenuActor> {
  return {
    combatantId: 'combatant-gorak',
    tokenId: 'token-gorak',
    name: 'Gorak',
    kind: 'creature',
    actions: await colossusActions(),
  };
}

function labels(menu: ReturnType<typeof buildTokenMenu>) {
  return menu.groups.map((group) => ({
    label: group.label,
    items: group.items.map(({ label, disabled }) => `${label}${disabled ? ' (grisé)' : ''}`),
  }));
}

describe('attackRange', () => {
  it('keeps a melee attack within its reach, read from the data of the action', async () => {
    const club = actionNamed(await colossusActions(), 'Gourdin');

    expect(attackRange(club, 1.5)).toEqual({
      reach: 'melee',
      status: 'inRange',
      detail: 'allonge 1,5 m',
    });
    expect(attackRange(club, 3)).toEqual({
      reach: 'melee',
      status: 'outOfRange',
      detail: "hors d'allonge : cible à 3 m, allonge 1,5 m",
    });
  });

  it('gives disadvantage at long range, and refuses a ranged attack beyond it', async () => {
    const javelin = actionNamed(await colossusActions(), 'Javelot');

    expect(attackRange(javelin, 9)?.status).toBe('inRange');
    expect(attackRange(javelin, 10.5)).toEqual({
      reach: 'ranged',
      status: 'longRange',
      detail: 'longue portée, avec désavantage : cible à 10,5 m',
    });
    expect(attackRange(javelin, 37.5)).toEqual({
      reach: 'ranged',
      status: 'outOfRange',
      detail: 'hors de portée : cible à 37,5 m, portée 36 m',
    });
  });

  it('ignores an action that is not an attack', async () => {
    const club = actionNamed(await colossusActions(), 'Gourdin');
    const save = {
      ...club,
      resolution: {
        type: 'save',
        ability: 'dex',
        dc: { type: 'fixed', value: 12 },
        onFailedSave: [],
        onSuccessfulSave: [],
      },
    } as unknown as Action;

    expect(attackRange(save, 1.5)).toBeNull();
  });
});

describe('buildTokenMenu', () => {
  it('offers the attacks of the creature whose turn it is, grouped by reach', async () => {
    const menu = buildTokenMenu({
      target: arwen,
      actor: await gorak(),
      hasCombat: true,
      distanceMeters: 6,
    });

    expect(menu.title).toBe('Actions sur Arwen');
    expect(menu.note).toBe('Gorak agit : c’est son tour.');
    expect(labels(menu)).toEqual([
      { label: 'Corps à corps', items: ['Gourdin (grisé)'] },
      { label: 'À distance', items: ['Javelot'] },
      { label: 'Pion', items: ['Ajouter un effet…'] },
    ]);
    expect(menu.groups[1]?.items[0]?.command).toEqual({
      kind: 'attack',
      actorId: 'combatant-gorak',
      actionKey: 'javelin',
      targetId: 'combatant-arwen',
    });
  });

  it('offers no attack outside of a combat, on the turn of a character or on the actor itself', async () => {
    const actor = await gorak();
    const noCombat = buildTokenMenu({
      target: arwen,
      actor: null,
      hasCombat: false,
      distanceMeters: null,
    });
    expect(noCombat.note).toBe('Aucun combat en cours : lancez un combat pour attaquer.');
    expect(labels(noCombat).map(({ label }) => label)).toEqual(['Pion']);

    const charactersTurn = buildTokenMenu({
      target: arwen,
      actor: { ...actor, kind: 'character', name: 'Borin', actions: [] },
      hasCombat: true,
      distanceMeters: 3,
    });
    expect(charactersTurn.note).toBe('C’est le tour de Borin : son joueur choisit son action.');
    expect(labels(charactersTurn).map(({ label }) => label)).toEqual(['Pion']);

    const itself = buildTokenMenu({
      target: {
        tokenId: 'token-gorak',
        name: 'Gorak',
        kind: 'creature',
        combatantId: 'combatant-gorak',
        hidden: false,
      },
      actor,
      hasCombat: true,
      distanceMeters: 0,
    });
    expect(itself.note).toBe('C’est le tour de Gorak : ouvrez le menu de sa cible.');
    expect(labels(itself)).toEqual([
      { label: 'Pion', items: ['Ajouter un effet…', 'Cacher aux joueurs'] },
    ]);
  });

  it('offers to show a hidden creature, and no effect on a token outside of the combat', async () => {
    const menu = buildTokenMenu({
      target: {
        tokenId: 'token-rat',
        name: 'Rat des cendres',
        kind: 'creature',
        combatantId: null,
        hidden: true,
      },
      actor: await gorak(),
      hasCombat: true,
      distanceMeters: 4.5,
    });

    expect(menu.note).toBe('Rat des cendres ne participe pas au combat.');
    expect(labels(menu)).toEqual([{ label: 'Pion', items: ['Montrer aux joueurs'] }]);
    expect(menu.groups[0]?.items[0]?.command).toEqual({
      kind: 'setHidden',
      tokenId: 'token-rat',
      hidden: false,
    });
  });

  it('offers the melee reactions of the creatures in reach of a character, on any turn', async () => {
    const colossus = await gorak();
    const reactors = [
      { ...colossus, distanceMeters: 1.5 },
      {
        ...colossus,
        combatantId: 'combatant-far',
        tokenId: 'token-far',
        name: 'Brute',
        distanceMeters: 9,
      },
    ];
    const borin: TokenMenuActor = {
      combatantId: 'combatant-borin',
      tokenId: 'token-borin',
      name: 'Borin',
      kind: 'character',
      actions: [],
    };

    const menu = buildTokenMenu({
      target: arwen,
      actor: borin,
      hasCombat: true,
      distanceMeters: 3,
      reactors,
    });

    expect(labels(menu)).toEqual([
      { label: 'Réactions', items: ['Gorak : Gourdin'] },
      { label: 'Pion', items: ['Ajouter un effet…'] },
    ]);
    expect(menu.groups[0]?.items[0]).toMatchObject({
      description: 'réaction, allonge 1,5 m',
      command: { kind: 'attack', actorId: 'combatant-gorak', targetId: 'combatant-arwen' },
    });
    const onCreature = buildTokenMenu({
      target: { ...arwen, kind: 'creature', name: 'Rat' },
      actor: borin,
      hasCombat: true,
      distanceMeters: 3,
      reactors,
    });
    expect(onCreature.groups.map(({ label }) => label)).not.toContain('Réactions');
  });
});
