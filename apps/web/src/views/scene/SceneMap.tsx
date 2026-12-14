import { useId } from 'react';
import { tokenAccessibleName } from '../../components/tokenLabels';
import {
  decorLabel,
  type PlayerMapCell,
  type PlayerMapTokenViewState,
  type PlayerMapViewState,
} from '../../viewModels/sceneMap';
import { MapCanvas, type MapFit, type MapInteraction } from './MapCanvas';
import { playerTokenProps } from './tokenProps';

export interface SceneMapProps {
  map: PlayerMapViewState;
  title: string;
  textView?: 'hidden' | 'details' | 'none';
  interaction?: MapInteraction;
  fit?: MapFit;
}

export function SceneMap({ map, title, textView = 'hidden', interaction, fit }: SceneMapProps) {
  const headingId = useId();
  const visibleCount = map.cells.filter((cell) => cell.visibility === 'visible').length;
  const exploredCount = map.cells.filter((cell) => cell.visibility === 'explored').length;
  const hiddenCount = map.cells.filter((cell) => cell.visibility === 'hidden').length;
  const tokens = map.cells.flatMap((cell) => cell.tokens.map((token) => ({ cell, token })));
  const areaNames = [...new Set(map.cells.flatMap((cell) => cell.areas))];
  const decor = map.cells.flatMap((cell) => cell.decor.map((kind) => ({ cell, kind })));

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      <figure className="player-map">
        <figcaption>{map.name}</figcaption>
        <MapCanvas
          map={map}
          interaction={interaction}
          fit={fit}
          label={`${map.name} : grille de ${map.cols} colonnes sur ${map.rows} lignes, ${visibleCount} cases visibles, ${exploredCount} explorées et ${hiddenCount} masquées.`}
        />
      </figure>
      {textView === 'details' ? (
        <details className="calculation">
          <summary>Vue texte de la carte</summary>
          <MapText map={map} tokens={tokens} areaNames={areaNames} decor={decor} />
        </details>
      ) : textView === 'none' ? null : (
        <div className="visually-hidden">
          <MapText map={map} tokens={tokens} areaNames={areaNames} decor={decor} />
        </div>
      )}
    </section>
  );
}

function formatMapCoordinate(col: number, row: number): string {
  let column = col + 1;
  let label = '';
  while (column > 0) {
    const remainder = (column - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    column = Math.floor((column - 1) / 26);
  }
  return `${label}${row + 1}`;
}

function MapText({
  map,
  tokens,
  areaNames,
  decor,
}: {
  map: PlayerMapViewState;
  tokens: { cell: PlayerMapCell; token: PlayerMapTokenViewState }[];
  areaNames: string[];
  decor: { cell: PlayerMapCell; kind: string }[];
}) {
  return (
    <>
      <h3>Pions sur la carte</h3>
      <ul aria-label="Pions sur la carte">
        {tokens.map(({ cell, token }) => (
          <li key={token.tokenId}>
            {tokenAccessibleName(playerTokenProps(token))}, case{' '}
            {formatMapCoordinate(cell.col, cell.row)}
          </li>
        ))}
      </ul>
      <h3>Autres éléments visibles</h3>
      <ul>
        {areaNames.map((name) => (
          <li key={`area-${name}`}>Zone : {name}</li>
        ))}
        {decor.map(({ cell, kind }, index) => (
          <li key={`decor-${kind}-${index}`}>
            {decorLabel(kind)}, case {formatMapCoordinate(cell.col, cell.row)}
          </li>
        ))}
        {map.walls.map((wall, index) => (
          <li key={`wall-${index}`}>
            Mur entre les sommets {wall.from.x}, {wall.from.y} et {wall.to.x}, {wall.to.y}
          </li>
        ))}
        {map.doors.map((door, index) => (
          <li key={`door-${index}`}>
            Porte {door.state === 'closed' ? 'fermée' : 'ouverte'} entre les sommets {door.from.x},{' '}
            {door.from.y} et {door.to.x}, {door.to.y}
          </li>
        ))}
      </ul>
    </>
  );
}
