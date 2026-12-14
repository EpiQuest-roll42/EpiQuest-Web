import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useRepositories } from '../app/repositoriesContext';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import type { Cell, MapGmView, Monster, SceneGmView, TokenGm } from '../models/api/schema';
import { errorCode } from './campaignMembership';
import { cellDistance, cellName } from './mapEditor';
import { buildTokenMenu, formatDistance, type TokenMenuView } from './tokenMenu';
import { tableKeys } from './tableQueries';

export const TOKEN_MOVE_OCCUPIED = 'Cette case est déjà occupée par un autre pion.';
export const TOKEN_MOVE_ERROR = 'Le pion n’a pas pu être déplacé. Réessayez.';
export const TOKEN_UPDATE_ERROR = 'Le pion n’a pas pu être modifié. Réessayez.';

export interface GmTokenCombatant {
  combatantId: string;
  tokenId: string;
  kind: 'character' | 'creature';
  name: string;
  isCurrent: boolean;
  monsterId: string | null;
}

export interface GmTokenControlsInput {
  campaignId: string;
  map: MapGmView | null;
  combatants: readonly GmTokenCombatant[];
  monsters: ReadonlyMap<string, Monster>;
  hasCombat: boolean;
  tokenName: (token: TokenGm) => string;
}

export interface GmTokenControls {
  selectedTokenId: string | null;
  selectToken: (tokenId: string) => void;
  menuFor: (tokenId: string) => TokenMenuView | null;
  canDrag: (tokenId: string) => boolean;
  describeMove: (tokenId: string, cell: Cell) => string;
  moveToken: (tokenId: string, cell: Cell) => Promise<boolean>;
  setHidden: (tokenId: string, hidden: boolean) => void;
  error: string | null;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? 's' : ''}`;
}

export function useGmTokenControls({
  campaignId,
  map,
  combatants,
  monsters,
  hasCombat,
  tokenName,
}: GmTokenControlsInput): GmTokenControls {
  const { maps } = useRepositories();
  const queryClient = useQueryClient();
  const announce = useRouteAnnouncement();
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tokenOf = (tokenId: string) => map?.tokens.find(({ id }) => id === tokenId) ?? null;
  const nameOf = (tokenId: string) => {
    const token = tokenOf(tokenId);
    return token === null ? 'Pion' : tokenName(token);
  };

  const storeToken = (token: TokenGm) => {
    queryClient.setQueryData<SceneGmView>(tableKeys.scene(campaignId), (scene) =>
      scene?.activeMap === undefined || scene.activeMap === null
        ? scene
        : {
            ...scene,
            activeMap: {
              ...scene.activeMap,
              tokens: scene.activeMap.tokens.map((entry) =>
                entry.id === token.id ? token : entry,
              ),
            },
          },
    );
    void queryClient.invalidateQueries({ queryKey: tableKeys.scene(campaignId) });
    void queryClient.invalidateQueries({ queryKey: tableKeys.journal(campaignId) });
  };

  const moveMutation = useMutation({
    mutationFn: (input: { mapId: string; tokenId: string; cell: Cell }) =>
      maps.updateMapToken(input.mapId, input.tokenId, { cell: input.cell }),
    onSuccess: (token) => {
      storeToken(token);
      setError(null);
      announce(`${tokenName(token)} déplacé en ${cellName(token.cell)}.`);
    },
  });

  const hiddenMutation = useMutation({
    mutationFn: (input: { mapId: string; tokenId: string; hidden: boolean }) =>
      maps.updateMapToken(input.mapId, input.tokenId, { hidden: input.hidden }),
    onSuccess: (token) => {
      storeToken(token);
      setError(null);
      const name = tokenName(token);
      announce(
        token.kind === 'creature' && token.hidden
          ? `${name} est caché aux joueurs.`
          : `${name} est visible des joueurs.`,
      );
    },
    onError: () => {
      setError(TOKEN_UPDATE_ERROR);
      announce(TOKEN_UPDATE_ERROR);
    },
  });

  const attemptMove = async (tokenId: string, cell: Cell): Promise<string | null> => {
    const token = tokenOf(tokenId);
    if (map === null || token === null || moveMutation.isPending) {
      return TOKEN_MOVE_ERROR;
    }
    if (token.cell.col === cell.col && token.cell.row === cell.row) {
      return null;
    }
    try {
      await moveMutation.mutateAsync({ mapId: map.id, tokenId, cell });
      return null;
    } catch (failure) {
      const message =
        errorCode(failure) === 'cell_occupied' ? TOKEN_MOVE_OCCUPIED : TOKEN_MOVE_ERROR;
      setError(message);
      announce(message);
      return message;
    }
  };

  return {
    selectedTokenId,
    selectToken: (tokenId) => {
      setSelectedTokenId(tokenId);
      setError(null);
    },
    menuFor: (tokenId) => {
      const token = tokenOf(tokenId);
      if (map === null || token === null) {
        return null;
      }
      const targetCombatant = combatants.find((entry) => entry.tokenId === tokenId) ?? null;
      const current = combatants.find(({ isCurrent }) => isCurrent) ?? null;
      const actorToken = current === null ? null : tokenOf(current.tokenId);
      const actorMonster =
        current?.monsterId === null || current === null
          ? undefined
          : monsters.get(current.monsterId);
      const distanceTo = (other: TokenGm) =>
        cellDistance(map.grid.type, other.cell, token.cell) * map.grid.cellSizeMeters;
      const reactors = combatants.flatMap((entry) => {
        const reactorToken = tokenOf(entry.tokenId);
        const monster = entry.monsterId === null ? undefined : monsters.get(entry.monsterId);
        if (entry.isCurrent || reactorToken === null || monster === undefined) {
          return [];
        }
        return [
          {
            combatantId: entry.combatantId,
            tokenId: entry.tokenId,
            name: entry.name,
            kind: entry.kind,
            actions: monster.actions,
            distanceMeters: distanceTo(reactorToken),
          },
        ];
      });
      return buildTokenMenu({
        target: {
          tokenId,
          name: nameOf(tokenId),
          kind: token.kind,
          combatantId: targetCombatant?.combatantId ?? null,
          hidden: token.kind === 'creature' && token.hidden,
        },
        actor:
          current === null
            ? null
            : {
                combatantId: current.combatantId,
                tokenId: current.tokenId,
                name: current.name,
                kind: current.kind,
                actions: actorMonster?.actions ?? [],
              },
        hasCombat,
        distanceMeters: actorToken === null ? null : distanceTo(actorToken),
        reactors,
      });
    },
    canDrag: (tokenId) => map !== null && tokenOf(tokenId) !== null,
    describeMove: (tokenId, cell) => {
      const token = tokenOf(tokenId);
      if (map === null || token === null) {
        return cellName(cell);
      }
      const cells = cellDistance(map.grid.type, token.cell, cell);
      return `${cellName(cell)} : ${plural(cells, 'case')}, ${formatDistance(cells * map.grid.cellSizeMeters)}`;
    },
    moveToken: async (tokenId, cell) => (await attemptMove(tokenId, cell)) === null,
    setHidden: (tokenId, hidden) => {
      if (map !== null && !hiddenMutation.isPending) {
        hiddenMutation.mutate({ mapId: map.id, tokenId, hidden });
      }
    },
    error,
  };
}
