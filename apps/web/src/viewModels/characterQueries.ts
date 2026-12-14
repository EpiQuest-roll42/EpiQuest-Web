export function characterQueryKey(characterId: string) {
  return ['characters', 'sheet', characterId] as const;
}
