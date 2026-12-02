import type { ScenePartyView } from '../api/schema';
import type { PlayerSceneRepository } from './PlayerSceneRepository';
import { MOCK_DEMO_CHARACTER, MOCK_DEMO_IDS } from './mockDemoData';

const DEMO_PLAYER_SCENE: ScenePartyView = {
  view: 'party',
  activeMap: null,
  round: 2,
  initiative: [
    {
      kind: 'character',
      tokenId: MOCK_DEMO_IDS.characterToken,
      characterId: MOCK_DEMO_CHARACTER.id,
      name: MOCK_DEMO_CHARACTER.name,
      hitPoints: { current: 8, max: 10, temporary: 0 },
    },
    {
      kind: 'creature',
      tokenId: MOCK_DEMO_IDS.creatureToken,
      displayName: 'Brute des brumes',
      healthState: 'wounded',
    },
  ],
  currentTurn: MOCK_DEMO_IDS.characterToken,
  document: null,
};

export function createMockPlayerSceneRepository(): PlayerSceneRepository {
  return {
    async getScene() {
      return structuredClone(DEMO_PLAYER_SCENE);
    },
  };
}
