import { useQueries } from '@tanstack/react-query';
import { useRepositories } from '../app/repositoriesContext';
import type { ActiveEffect, MapGmView } from '../models/api/schema';
import type { GmMapCharacter } from './sceneMap';

export interface MapCharacterInfo extends GmMapCharacter {
  armorClass: number | null;
  effects: ActiveEffect[];
}

function characterIdsOf(map: MapGmView | null): string[] {
  return (map?.tokens ?? []).flatMap((token) =>
    token.kind === 'character' ? [token.characterId] : [],
  );
}

export function useMapCharacters(map: MapGmView | null): Map<string, MapCharacterInfo> {
  const { characters } = useRepositories();
  const characterQueries = useQueries({
    queries: characterIdsOf(map).map((characterId) => ({
      queryKey: ['characters', 'sheet', characterId],
      queryFn: () => characters.get(characterId),
    })),
  });
  const info = new Map<string, MapCharacterInfo>();
  for (const { data } of characterQueries) {
    if (data !== undefined && data.view !== 'party') {
      info.set(data.id, {
        name: data.name,
        hitPoints: data.hitPoints ?? { current: 0, max: 0, temporary: 0 },
        armorClass: data.armorClass?.value ?? null,
        effects: data.effects,
      });
    }
  }
  return info;
}
