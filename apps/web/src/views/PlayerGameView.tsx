import { BedDouble, Coffee } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '../components/Button';
import type { CharacterRestState } from '../viewModels/useCharacterRest';
import { usePlayerGame, type GameDocument, type QuickSheet } from '../viewModels/usePlayerGame';
import type { PlayerSceneViewState } from '../viewModels/sceneMap';
import { LongRestDialog, ShortRestDialog } from './character/SheetDialogs';
import { SceneMap } from './scene/SceneMap';
import { DiceRoller } from './table/DiceRoller';
import { JournalPanel } from './table/JournalPanel';
import styles from './table/Table.module.css';

export function PlayerGameView() {
  const state = usePlayerGame();

  if (state.error !== null || state.isLoading) {
    return (
      <div className={`page ${styles.page}`}>
        <h1 tabIndex={-1}>Partie</h1>
        {state.error === null ? (
          <p className="note">Chargement de la partie…</p>
        ) : (
          <div className={`error-alert ${styles.alert}`}>
            <p role="alert">{state.error}</p>
            <Button variant="secondary" onClick={state.retry}>
              Réessayer
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`page ${styles.page}`}>
      <div className={styles.header}>
        <div className={styles.headerText}>
          <p className={styles.eyebrow}>
            {state.sessionLabel ?? 'Pas de séance en cours'}
            {state.scene?.round === null || state.scene === null
              ? ''
              : ` · Round ${state.scene.round}`}
          </p>
          <h1 className={styles.title} tabIndex={-1}>
            {state.campaignName}
          </h1>
        </div>
      </div>

      {state.sessionLabel === null ? (
        <p className="note">
          Le MJ n'a pas encore ouvert de séance. La carte et le journal se mettront à jour quand
          elle commencera.
        </p>
      ) : null}

      <div className={styles.layout}>
        <div className={styles.main}>
          {state.scene === null ? null : <TurnOrder scene={state.scene} />}
          {state.scene?.map === null || state.scene === null ? (
            <section className="card">
              <p className="note">Aucune carte affichée pour le moment.</p>
            </section>
          ) : (
            <div className="card">
              <SceneMap map={state.scene.map} title="Carte" textView="details" />
            </div>
          )}
          {state.shownDocument === null ? null : <ShownDocument document={state.shownDocument} />}
          <JournalPanel groups={state.journal} />
        </div>
        <div className={styles.side}>
          <CharacterPanel
            character={state.character}
            hasCharacter={state.hasCharacter}
            rest={state.rest}
            restBlocked={state.restBlocked}
          />
          <DiceRoller dice={state.dice} />
          <DocumentsPanel documents={state.documents} />
        </div>
      </div>
    </div>
  );
}

function TurnOrder({ scene }: { scene: PlayerSceneViewState }) {
  const titleId = useId();
  return (
    <section className={`card stack ${styles.panel}`} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.panelTitle}>
        Initiative
      </h2>
      {scene.round === null ? (
        <p className="note">Aucun combat en cours.</p>
      ) : (
        <>
          {scene.currentTurnLabel === null ? null : <p>{scene.currentTurnLabel}</p>}
          <ol className={styles.initiative} aria-labelledby={titleId}>
            {scene.turns.map((turn, index) => (
              <li
                key={turn.tokenId}
                className={styles.initiativeItem}
                aria-current={turn.isCurrentTurn ? 'step' : undefined}
              >
                <span className={styles.initiativeMeta}>{index + 1}</span>
                <span className={styles.initiativeName}>{turn.name}</span>
                {turn.isCurrentTurn ? <span className="badge badge--success">Son tour</span> : null}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function ShownDocument({ document }: { document: GameDocument }) {
  const titleId = useId();
  return (
    <section
      className={`card stack ${styles.panel} ${styles.documentShown}`}
      aria-labelledby={titleId}
    >
      <p className={styles.eyebrow}>Document révélé</p>
      <h2 id={titleId} className={styles.panelTitle}>
        {document.title}
      </h2>
      {document.body === null ? null : <p className={styles.documentBody}>{document.body}</p>}
    </section>
  );
}

function hitPointsLevel(percent: number): 'low' | 'mid' | 'high' {
  return percent <= 25 ? 'low' : percent <= 50 ? 'mid' : 'high';
}

function CharacterPanel({
  character,
  hasCharacter,
  rest,
  restBlocked,
}: {
  character: QuickSheet | null;
  hasCharacter: boolean;
  rest: CharacterRestState;
  restBlocked: string | null;
}) {
  const titleId = useId();
  const [dialog, setDialog] = useState<'short' | 'long' | null>(null);
  return (
    <section className={`card stack ${styles.panel}`} aria-labelledby={titleId}>
      <p className={styles.eyebrow}>Ma fiche</p>
      <h2 id={titleId} className={styles.panelTitle}>
        {character?.name ?? 'Mon personnage'}
      </h2>
      {character === null ? (
        <p className="note">
          {hasCharacter
            ? 'Chargement de votre fiche…'
            : "Vous n'avez pas encore choisi de personnage pour cette campagne."}
        </p>
      ) : (
        <>
          <p className={styles.eyebrow}>{character.summary}</p>
          {character.hitPoints === null ? (
            <p>PV à déterminer</p>
          ) : (
            <div className={styles.hitPoints}>
              <p className={styles.hitPointsLabel}>{character.hitPoints.label}</p>
              <div className={styles.hitPointsBar} aria-hidden="true">
                <span
                  className={styles.hitPointsFill}
                  data-level={hitPointsLevel(character.hitPointsPercent)}
                  style={{ width: `${character.hitPointsPercent}%` }}
                />
              </div>
            </div>
          )}
          {character.deathSaves === null ? null : (
            <p>
              <span className={styles.statLabel}>Jets contre la mort : </span>
              {character.deathSaves}
            </p>
          )}
          <dl className={styles.stats}>
            {character.stats.map((stat) => (
              <div key={stat.label} className={styles.stat}>
                <dt className={styles.statLabel}>{stat.label}</dt>
                <dd className={styles.statValue}>{stat.value}</dd>
              </div>
            ))}
          </dl>
          <h3 className={styles.subTitle}>Caractéristiques</h3>
          <dl className={styles.abilities}>
            {character.abilities.map((ability) => (
              <div key={ability.code} className={styles.ability}>
                <dt className={styles.statLabel}>
                  <span aria-hidden="true">{ability.abbreviation}</span>
                  <span className="visually-hidden">{ability.label}</span>
                </dt>
                <dd className={styles.statValue}>{ability.modifier}</dd>
              </div>
            ))}
          </dl>
          <h3 className={styles.subTitle}>Ressources</h3>
          <dl className={styles.resources}>
            <div>
              <dt className={styles.statLabel}>Dés de vie</dt>
              <dd>{character.hitDice ?? '—'}</dd>
            </div>
            {character.spellSlots.length === 0 ? null : (
              <div>
                <dt className={styles.statLabel}>Emplacements de sorts</dt>
                {character.spellSlots.map((slot) => (
                  <dd key={slot}>{slot}</dd>
                ))}
              </div>
            )}
          </dl>
          <h3 className={styles.subTitle}>Effets</h3>
          {character.effects.length === 0 ? (
            <p className="note">Aucun effet en cours.</p>
          ) : (
            <ul className={styles.list}>
              {character.effects.map((effect) => (
                <li key={effect.id}>
                  <span className="badge badge--warning">{effect.name}</span> {effect.duration}
                </li>
              ))}
            </ul>
          )}
          <h3 className={styles.subTitle}>Repos</h3>
          {restBlocked === null ? (
            <div className={styles.actions}>
              <Button variant="secondary" icon={Coffee} onClick={() => setDialog('short')}>
                Repos court
              </Button>
              <Button variant="secondary" icon={BedDouble} onClick={() => setDialog('long')}>
                Repos long
              </Button>
            </div>
          ) : (
            <p className="note">{restBlocked}</p>
          )}
          {rest.restSummary === null ? null : <p className="note">{rest.restSummary}</p>}
          <a className="button button--secondary" href={character.sheetPath}>
            Ouvrir ma fiche
          </a>
          {dialog === 'short' ? (
            <ShortRestDialog
              hitDiceRemaining={character.hitDiceRemaining}
              hitDiceLabel={character.hitDice ?? '—'}
              error={rest.restError}
              isPending={rest.isResting}
              onClose={() => setDialog(null)}
              onRest={(hitDice) => {
                void rest.shortRest(hitDice).then((done) => {
                  if (done) setDialog(null);
                });
              }}
            />
          ) : null}
          {dialog === 'long' ? (
            <LongRestDialog
              error={rest.restError}
              isPending={rest.isResting}
              onClose={() => setDialog(null)}
              onRest={() => {
                void rest.longRest().then((done) => {
                  if (done) setDialog(null);
                });
              }}
            />
          ) : null}
        </>
      )}
    </section>
  );
}

function DocumentsPanel({ documents }: { documents: readonly GameDocument[] }) {
  const titleId = useId();
  return (
    <section className={`card stack ${styles.panel}`} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.panelTitle}>
        Documents révélés
      </h2>
      {documents.length === 0 ? (
        <p className="note">Le MJ n'a révélé aucun document.</p>
      ) : (
        <ul className={styles.documents}>
          {documents.map((document) => (
            <li key={document.id} className={styles.document}>
              <h3 className={styles.subTitle}>{document.title}</h3>
              <p className={styles.journalTime}>
                <time dateTime={document.revealedAt}>{document.revealedLabel}</time>
                {document.isShown ? " · affiché sur l'écran de table" : ''}
              </p>
              {document.body === null ? null : (
                <p className={styles.documentBody}>{document.body}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
