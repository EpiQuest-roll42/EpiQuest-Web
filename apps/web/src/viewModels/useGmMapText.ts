import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import type { CellSet, MapGmView, TokenGm } from '../models/api/schema';
import { cellDistance, cellName, formatMeters, segmentLabel, templateLabel } from './mapEditor';
import { gmJournalLines, type JournalLine } from './journal';
import { decodeCellSet } from './sceneMap';
import { GM_JOURNAL_LIMIT, TABLE_REFRESH_MS, tableKeys } from './tableQueries';
import { useMapCharacters } from './useMapCharacters';

export const MAP_EVENTS_SHOWN = 5;

export interface GmMapTextToken {
  id: string;
  name: string;
  cell: string;
  distance: string | null;
}

export interface GmMapTextState {
  tokens: GmMapTextToken[];
  tokenOptions: { value: string; label: string }[];
  selectedTokenId: string;
  selectToken: (tokenId: string) => void;
  areas: string[];
  doors: string[];
  fog: string;
  templates: string[];
  events: JournalLine[];
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? 's' : ''}`;
}

function tokenNameOf(token: TokenGm, names: Map<string, { name: string }>): string {
  const base =
    token.kind === 'creature'
      ? token.displayName
      : (names.get(token.characterId)?.name ?? 'Personnage');
  return token.kind === 'creature' && token.hidden ? `${base} (caché)` : base;
}

export function useGmMapText(): GmMapTextState {
  const { campaignId = '' } = useParams();
  const { scenes, journal } = useRepositories();
  const [selectedTokenId, setSelectedTokenId] = useState('');

  const sceneQuery = useQuery({
    queryKey: tableKeys.scene(campaignId),
    queryFn: () => scenes.getScene(campaignId),
  });
  const journalQuery = useQuery({
    queryKey: tableKeys.journal(campaignId),
    queryFn: () => journal.listJournal(campaignId, { limit: GM_JOURNAL_LIMIT }),
    refetchInterval: TABLE_REFRESH_MS,
  });
  const events =
    journalQuery.data?.view === 'gm'
      ? gmJournalLines(
          journalQuery.data.items
            .filter(({ type }) => type === 'tokenMoved' || type === 'doorChanged')
            .slice(0, MAP_EVENTS_SHOWN),
          () => '',
        )
      : [];
  const map: MapGmView | null =
    sceneQuery.data?.view === 'gm' ? (sceneQuery.data.activeMap ?? null) : null;
  const names = useMapCharacters(map);

  if (map === null) {
    return {
      tokens: [],
      tokenOptions: [],
      selectedTokenId: '',
      selectToken: () => undefined,
      areas: [],
      doors: [],
      fog: '',
      templates: [],
      events,
    };
  }

  const cellCount = map.grid.cols * map.grid.rows;
  const decode = (cellSet: CellSet) => {
    try {
      return decodeCellSet(cellSet, cellCount);
    } catch {
      return new Set<number>();
    }
  };
  const selected = map.tokens.find(({ id }) => id === selectedTokenId) ?? null;
  const visible = decode(map.fog.visible);
  const explored = decode(map.fog.explored);
  const exploredOnly = [...explored].filter((index) => !visible.has(index)).length;
  const hidden = cellCount - visible.size - exploredOnly;

  return {
    tokens: map.tokens.map((token) => {
      const distance =
        selected === null || selected.id === token.id
          ? null
          : cellDistance(map.grid.type, selected.cell, token.cell);
      return {
        id: token.id,
        name: tokenNameOf(token, names),
        cell: cellName(token.cell),
        distance:
          distance === null
            ? null
            : `${plural(distance, 'case')}, ${formatMeters(distance, map.grid.cellSizeMeters)}`,
      };
    }),
    tokenOptions: [
      { value: '', label: 'Aucun pion choisi' },
      ...map.tokens.map((token) => ({
        value: token.id,
        label: `${tokenNameOf(token, names)} (${cellName(token.cell)})`,
      })),
    ],
    selectedTokenId,
    selectToken: setSelectedTokenId,
    areas: map.areas.map((area) => {
      const cells = decode(area.cells);
      const inside = map.tokens
        .filter((token) => cells.has(token.cell.row * map.grid.cols + token.cell.col))
        .map((token) => tokenNameOf(token, names));
      return [
        `${area.name}${area.public ? '' : ' (réservée au MJ)'} : ${plural(cells.size, 'case')}`,
        inside.length === 0 ? 'aucun pion' : `pions : ${inside.join(', ')}`,
      ].join(', ');
    }),
    doors: map.doors.map(
      (door) =>
        `Porte${door.secret ? ' secrète' : ''} ${door.state === 'open' ? 'ouverte' : 'fermée'} ${segmentLabel(door)}`,
    ),
    fog: map.revealAll
      ? 'Toute la carte est visible des joueurs.'
      : `${plural(visible.size, 'case')} visible${visible.size > 1 ? 's' : ''} des joueurs, ${exploredOnly} explorée${exploredOnly > 1 ? 's' : ''}, ${hidden} cachée${hidden > 1 ? 's' : ''}.`,
    templates: map.templates.map((template) =>
      templateLabel(
        template.area,
        template.label,
        decode(template.affectedCells).size,
        template.public,
      ),
    ),
    events,
  };
}
