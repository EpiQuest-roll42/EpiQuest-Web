import { Button } from '../components/Button';
import { Token, type TokenProps } from '../components/Token';
import { tokenAccessibleName } from '../components/tokenLabels';
import { usePlayerDisplay } from '../viewModels/usePlayerDisplay';
import { usePlayerRolls } from '../viewModels/usePlayerRolls';
import {
  usePlayerScene,
  type PlayerMapCell,
  type PlayerMapTokenViewState,
  type PlayerMapViewState,
} from '../viewModels/usePlayerScene';
import styles from './PlayerDisplayView.module.css';

export function PlayerDisplayView() {
  const { hasToken, displayToken } = usePlayerDisplay();
  const { scene, hasCampaignId, isLoading, error, retry } = usePlayerScene(displayToken);
  const {
    rolls,
    isLoading: rollsLoading,
    error: rollsError,
    retry: retryRolls,
  } = usePlayerRolls(displayToken);

  return (
    <>
      <h1 tabIndex={-1}>Vue joueurs</h1>
      {!hasToken || !hasCampaignId ? (
        <p>Ouvrez la vue depuis l\'écran du maître du jeu pour afficher la partie.</p>
      ) : isLoading ? (
        <p role="status">Chargement de la vue joueurs…</p>
      ) : error !== null ? (
        <section role="alert">
          <p>{error}</p>
          <Button variant="secondary" onClick={() => void retry()}>
            Réessayer
          </Button>
        </section>
      ) : scene !== null ? (
        <>
          <section aria-labelledby="player-turn-order-heading">
            <h2 id="player-turn-order-heading">Ordre des tours</h2>
            {scene.round === null ? (
              <p>Aucun combat en cours.</p>
            ) : (
              <>
                <p>Round {scene.round}</p>
                {scene.currentTurnLabel === null ? null : (
                  <p aria-live="polite">{scene.currentTurnLabel}</p>
                )}
                {scene.turns.length === 0 ? (
                  <p>Aucun combattant dans l\'ordre des tours.</p>
                ) : (
                  <ol aria-label="Ordre des tours">
                    {scene.turns.map((turn) => (
                      <li key={turn.tokenId} aria-current={turn.isCurrentTurn ? 'step' : undefined}>
                        {turn.isCurrentTurn ? <strong>{turn.name}</strong> : turn.name}
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )}
          </section>
          {scene.map === null ? <p>Aucune carte active.</p> : <PlayerMap map={scene.map} />}
          <section aria-labelledby="player-rolls-heading" className={styles.playerRolls}>
            <h2 id="player-rolls-heading">Derniers jets publics</h2>
            {rollsLoading ? (
              <p role="status">Chargement des jets publics…</p>
            ) : rollsError !== null ? (
              <section role="alert">
                <p>{rollsError}</p>
                <Button variant="secondary" onClick={() => void retryRolls()}>
                  Réessayer les jets
                </Button>
              </section>
            ) : rolls === null || rolls.length === 0 ? (
              <p>Aucun jet public récent.</p>
            ) : (
              <ol aria-labelledby="player-rolls-heading" className={styles.rollList}>
                {rolls.map((roll, index) => (
                  <li className={styles.rollItem} key={roll.id ?? `${roll.createdAt}-${index}`}>
                    <p>
                      {roll.characterName === null ? '' : `${roll.characterName} · `}
                      {roll.rollerName} : <code>{roll.expression}</code> = {roll.total}
                    </p>
                    <time className={styles.rollTimestamp} dateTime={roll.createdAt}>
                      {formatRollDate(roll.createdAt)}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      ) : null}
    </>
  );
}

function PlayerMap({ map }: { map: PlayerMapViewState }) {
  const visibleCount = map.cells.filter((cell) => cell.visibility === 'visible').length;
  const exploredCount = map.cells.filter((cell) => cell.visibility === 'explored').length;
  const hiddenCount = map.cells.filter((cell) => cell.visibility === 'hidden').length;
  const tokens = map.cells.flatMap((cell) => cell.tokens.map((token) => ({ cell, token })));
  const areaNames = [...new Set(map.cells.flatMap((cell) => cell.areas))];
  const decor = map.cells.flatMap((cell) => cell.decor.map((kind) => ({ cell, kind })));

  return (
    <section aria-labelledby="player-map-heading">
      <h2 id="player-map-heading">Carte des joueurs</h2>
      <figure className="player-map">
        <figcaption>{map.name}</figcaption>
        <div
          className="player-map__board"
          role="img"
          aria-label={`${map.name} : grille de ${map.cols} colonnes sur ${map.rows} lignes, ${visibleCount} cases visibles, ${exploredCount} explorées et ${hiddenCount} masquées.`}
          style={{
            width: `min(100%, 72rem, ${(70 * map.cols) / map.rows}vh)`,
            aspectRatio: `${map.cols} / ${map.rows}`,
          }}
        >
          <div
            className="player-map__cells"
            aria-hidden="true"
            style={{
              gridTemplateColumns: `repeat(${map.cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${map.rows}, minmax(0, 1fr))`,
            }}
          >
            {map.cells.map((cell) => (
              <div
                key={`${cell.col}-${cell.row}`}
                className={mapCellClassName(cell, map.gridType)}
                style={{ gridColumn: cell.col + 1, gridRow: cell.row + 1 }}
              >
                {cell.areas.length > 0 ? <span className="player-map__area" /> : null}
                {cell.decor.map((kind, index) => (
                  <span className="player-map__decor" key={`${kind}-${index}`} />
                ))}
                {cell.tokens.map((token) => (
                  <span className="player-map__token" key={token.tokenId}>
                    <Token {...playerTokenProps(token)} />
                  </span>
                ))}
              </div>
            ))}
          </div>
          {map.gridType === 'square' ? (
            <svg
              className="player-map__geometry"
              viewBox={`0 0 ${map.cols} ${map.rows}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              {map.walls.map((wall, index) => (
                <line
                  className="player-map__wall"
                  key={`wall-${index}`}
                  x1={wall.from.x}
                  y1={wall.from.y}
                  x2={wall.to.x}
                  y2={wall.to.y}
                />
              ))}
              {map.doors.map((door, index) => (
                <line
                  className={`player-map__door player-map__door--${door.state}`}
                  key={`door-${index}`}
                  x1={door.from.x}
                  y1={door.from.y}
                  x2={door.to.x}
                  y2={door.to.y}
                />
              ))}
            </svg>
          ) : null}
        </div>
      </figure>
      <div className="visually-hidden">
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
              {kind}, case {formatMapCoordinate(cell.col, cell.row)}
            </li>
          ))}
          {map.walls.map((wall, index) => (
            <li key={`wall-${index}`}>
              Mur entre les sommets {wall.from.x}, {wall.from.y} et {wall.to.x}, {wall.to.y}
            </li>
          ))}
          {map.doors.map((door, index) => (
            <li key={`door-${index}`}>
              Porte {door.state === 'closed' ? 'fermée' : 'ouverte'} entre les sommets {door.from.x}
              , {door.from.y} et {door.to.x}, {door.to.y}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function mapCellClassName(cell: PlayerMapCell, gridType: PlayerMapViewState['gridType']): string {
  return [
    'player-map__cell',
    `player-map__cell--${cell.visibility}`,
    gridType === 'hex' ? 'player-map__cell--hex' : null,
  ]
    .filter(Boolean)
    .join(' ');
}

function playerTokenProps(token: PlayerMapTokenViewState): TokenProps {
  return token.kind === 'character'
    ? {
        kind: 'character',
        name: token.name,
        side: 'ally',
        hitPoints: token.hitPoints,
      }
    : {
        kind: 'creature',
        name: token.name,
        side: 'enemy',
        healthState: token.healthState,
      };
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

function formatRollDate(createdAt: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(createdAt));
}
