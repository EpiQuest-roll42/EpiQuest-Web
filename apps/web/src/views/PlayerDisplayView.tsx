import { Button } from '../components/Button';
import { usePlayerDisplay } from '../viewModels/usePlayerDisplay';
import { usePlayerScene } from '../viewModels/usePlayerScene';

export function PlayerDisplayView() {
  const { hasToken, displayToken } = usePlayerDisplay();
  const { scene, hasCampaignId, isLoading, error, retry } = usePlayerScene(displayToken);

  return (
    <>
      <h1 tabIndex={-1}>Vue joueurs</h1>
      {!hasToken || !hasCampaignId ? (
        <p>Ouvrez la vue depuis l’écran du maître du jeu pour afficher la partie.</p>
      ) : isLoading ? (
        <p role="status">Chargement de l’ordre des tours…</p>
      ) : error !== null ? (
        <section role="alert">
          <p>{error}</p>
          <Button variant="secondary" onClick={() => void retry()}>
            Réessayer
          </Button>
        </section>
      ) : scene !== null ? (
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
                <p>Aucun combattant dans l’ordre des tours.</p>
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
      ) : null}
    </>
  );
}
