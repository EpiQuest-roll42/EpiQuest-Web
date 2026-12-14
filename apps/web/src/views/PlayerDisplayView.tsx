import { Heart, HeartCrack, Skull, type LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { Button } from '../components/Button';
import { healthStateLabel, type TokenHealthState } from '../components/tokenLabels';
import type { PlayerSceneViewState, PlayerShownDocument, PlayerTurn } from '../viewModels/sceneMap';
import { usePlayerDisplay } from '../viewModels/usePlayerDisplay';
import { usePlayerRolls, type PlayerRollsScreenState } from '../viewModels/usePlayerRolls';
import { usePlayerScene } from '../viewModels/usePlayerScene';
import styles from './PlayerDisplayView.module.css';
import { SceneMap } from './scene/SceneMap';

const HEALTH_STYLES: Record<TokenHealthState, { icon: LucideIcon; badge: string }> = {
  unharmed: { icon: Heart, badge: 'badge--success' },
  wounded: { icon: HeartCrack, badge: 'badge--warning' },
  down: { icon: Skull, badge: 'badge--danger' },
};

const timeFormat = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short' });

export function PlayerDisplayView() {
  const { hasToken, displayToken } = usePlayerDisplay();
  const sceneState = usePlayerScene(displayToken);
  const rolls = usePlayerRolls(displayToken);
  const { scene } = sceneState;

  return (
    <div className={styles.screen}>
      <header className={styles.bar}>
        <div className={styles.heading}>
          <h1 tabIndex={-1} className={styles.title}>
            Écran de table
          </h1>
          {scene === null || scene.map === null ? null : (
            <p className={styles.mapName}>{scene.map.name}</p>
          )}
        </div>
        <p className={styles.turn} aria-live="polite">
          {scene === null || scene.round === null
            ? ''
            : `Round ${scene.round}${scene.currentTurnLabel === null ? '' : ` · ${scene.currentTurnLabel}`}`}
        </p>
        <p role="status" className={styles.warning}>
          {sceneState.refreshFailed || rolls.refreshFailed
            ? 'La dernière mise à jour a échoué : nouvel essai dans quelques secondes.'
            : ''}
        </p>
      </header>

      {!hasToken || !sceneState.hasCampaignId ? (
        <p className="note">
          Ouvrez l'écran de table depuis l'écran du maître du jeu pour afficher la partie.
        </p>
      ) : sceneState.isLoading ? (
        <p role="status">Chargement de l'écran de table…</p>
      ) : sceneState.error !== null ? (
        <section role="alert" className={`card stack ${styles.problem}`}>
          <p>{sceneState.error}</p>
          {sceneState.linkInvalid ? null : (
            <Button variant="secondary" onClick={() => void sceneState.retry()}>
              Réessayer
            </Button>
          )}
        </section>
      ) : scene !== null ? (
        <div className={styles.stage}>
          <div className={styles.main}>
            {scene.document !== null ? (
              <ShownDocument document={scene.document} />
            ) : scene.map === null ? (
              <section className="card">
                <p className="note">Aucune carte affichée pour le moment.</p>
              </section>
            ) : (
              <div className={`card ${styles.map}`}>
                <SceneMap map={scene.map} title="Carte" fit="screen" />
              </div>
            )}
          </div>
          <div className={styles.side}>
            <Initiative scene={scene} />
            <PublicRolls state={rolls} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Initiative({ scene }: { scene: PlayerSceneViewState }) {
  const titleId = useId();
  return (
    <section className={`card stack ${styles.panel}`} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.panelTitle}>
        Initiative
      </h2>
      {scene.round === null ? (
        <p className="note">Aucun combat en cours.</p>
      ) : scene.turns.length === 0 ? (
        <p className="note">Aucun combattant dans l'ordre des tours.</p>
      ) : (
        <ol className={styles.initiative} aria-labelledby={titleId}>
          {scene.turns.map((turn, index) => (
            <li
              key={turn.tokenId}
              className={styles.turnItem}
              aria-current={turn.isCurrentTurn ? 'step' : undefined}
            >
              <span className={styles.turnOrder} aria-hidden="true">
                {index + 1}
              </span>
              <span className={styles.turnName}>{turn.name}</span>
              <span className={styles.turnBadges}>
                <TurnHealth turn={turn} />
                {turn.isCurrentTurn ? <span className="badge badge--accent">Son tour</span> : null}
              </span>
              {turn.conditions.length === 0 ? null : (
                <ul className={styles.conditions} aria-label={`Effets sur ${turn.name}`}>
                  {turn.conditions.map((condition) => (
                    <li key={condition} className="badge">
                      {condition}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function TurnHealth({ turn }: { turn: PlayerTurn }) {
  if (turn.kind === 'character') {
    const { current, max } = turn.hitPoints;
    return (
      <>
        <span className={styles.hitPoints}>
          <span aria-hidden="true">
            {current}/{max} PV
          </span>
          <span className="visually-hidden">
            {current} PV sur {max}
          </span>
        </span>
        {current <= 0 ? <HealthBadge state="down" /> : null}
      </>
    );
  }
  return <HealthBadge state={turn.healthState} />;
}

function HealthBadge({ state }: { state: TokenHealthState }) {
  const { icon: Icon, badge } = HEALTH_STYLES[state];
  const label = healthStateLabel(state);
  return (
    <span className={`badge ${badge}`}>
      <Icon aria-hidden="true" />
      {label.charAt(0).toLocaleUpperCase('fr') + label.slice(1)}
    </span>
  );
}

function ShownDocument({ document }: { document: PlayerShownDocument }) {
  const titleId = useId();
  return (
    <section className={`card stack ${styles.document}`} aria-labelledby={titleId}>
      <p className={styles.eyebrow}>Document révélé</p>
      <h2 id={titleId} className={styles.documentTitle}>
        {document.title}
      </h2>
      {document.body === null ? null : <p className={styles.documentBody}>{document.body}</p>}
      <p className="note">La carte reviendra quand le MJ retirera ce document de l'écran.</p>
    </section>
  );
}

function PublicRolls({ state }: { state: PlayerRollsScreenState }) {
  const titleId = useId();
  return (
    <section className={`card stack ${styles.panel}`} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.panelTitle}>
        Derniers jets publics
      </h2>
      {state.isLoading ? (
        <p role="status">Chargement des jets publics…</p>
      ) : state.error !== null ? (
        <div role="alert" className="stack">
          <p>{state.error}</p>
          {state.linkInvalid ? null : (
            <Button variant="secondary" onClick={() => void state.retry()}>
              Réessayer les jets
            </Button>
          )}
        </div>
      ) : state.rolls === null || state.rolls.length === 0 ? (
        <p className="note">Aucun jet public récent.</p>
      ) : (
        <ol aria-labelledby={titleId} className={styles.rolls}>
          {state.rolls.map((roll, index) => (
            <li className={styles.roll} key={roll.id ?? `${roll.createdAt}-${index}`}>
              <p className={styles.rollLine}>
                {roll.characterName === null ? '' : `${roll.characterName} · `}
                {roll.rollerName} : <code>{roll.expression}</code> ={' '}
                <strong className={styles.rollTotal}>{roll.total}</strong>
              </p>
              <time className={styles.rollTime} dateTime={roll.createdAt}>
                {timeFormat.format(new Date(roll.createdAt))}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
