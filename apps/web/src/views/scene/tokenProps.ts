import type { TokenProps } from '../../components/Token';
import type { PlayerMapTokenViewState } from '../../viewModels/sceneMap';

export function playerTokenProps(token: PlayerMapTokenViewState): TokenProps {
  return token.kind === 'character'
    ? {
        kind: 'character',
        name: token.name,
        side: 'ally',
        hitPoints: token.hitPoints,
      }
    : {
        kind: 'creature',
        name: token.hidden === true ? `${token.name} (caché)` : token.name,
        side: 'enemy',
        healthState: token.healthState,
      };
}
