import { useState } from 'react';
import { Button } from '../components/Button';
import { useGameMasterTable } from '../viewModels/useGameMasterTable';
import { useOpenPlayerDisplay } from '../viewModels/useOpenPlayerDisplay';
import type { MapInteraction } from './scene/MapCanvas';
import { SceneMap } from './scene/SceneMap';
import { GmMapText } from './table/GmMapText';
import { StartCombatButton } from './table/CombatControls';
import { DiceRoller } from './table/DiceRoller';
import {
  ActForm,
  AddEffectButton,
  AddEffectDialog,
  GmDocuments,
  GmInitiative,
  PendingActions,
} from './table/GmPanels';
import { JournalPanel } from './table/JournalPanel';
import styles from './table/Table.module.css';

export function GameMasterView() {
  const table = useGameMasterTable();
  const display = useOpenPlayerDisplay();
  const [effectTargetId, setEffectTargetId] = useState<string | null>(null);
  const { tokens } = table;
  const interaction: MapInteraction = {
    selectedTokenId: tokens.selectedTokenId,
    onSelectToken: tokens.selectToken,
    menuFor: tokens.menuFor,
    canDrag: tokens.canDrag,
    describeMove: tokens.describeMove,
    onMoveToken: tokens.moveToken,
    error: tokens.error,
    onCommand: (command) => {
      switch (command.kind) {
        case 'attack':
          table.proposeAttack(command.actorId, command.actionKey, command.targetId);
          break;
        case 'setHidden':
          tokens.setHidden(command.tokenId, command.hidden);
          break;
        case 'effect':
          setEffectTargetId(command.targetId);
          break;
      }
    },
  };

  const openDisplayButton = (
    <Button
      variant="secondary"
      isLoading={display.isOpening}
      onClick={() => void display.openPlayerDisplay()}
    >
      Ouvrir l'écran de table
    </Button>
  );

  if (table.error !== null || table.isLoading) {
    return (
      <div className={`page ${styles.page}`}>
        <h1 tabIndex={-1}>Campagne</h1>
        {table.error === null ? (
          <p className="note">Chargement de la table…</p>
        ) : (
          <div className={`error-alert ${styles.alert}`}>
            <p role="alert">{table.error}</p>
            <Button variant="secondary" onClick={table.retry}>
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
            {table.sessionLabel ?? 'Pas de séance en cours'} · Vue MJ
          </p>
          <h1 className={styles.title} tabIndex={-1}>
            {table.campaignName}
          </h1>
        </div>
        <div className={styles.headerActions}>
          <a className="button button--secondary" href={table.preparationPath}>
            Préparer la campagne
          </a>
          {table.hasOpenSession ? (
            <Button
              variant="secondary"
              isLoading={table.isSessionPending}
              onClick={table.endSession}
            >
              Clore la séance
            </Button>
          ) : (
            <Button isLoading={table.isSessionPending} onClick={table.startSession}>
              Ouvrir une séance
            </Button>
          )}
          {openDisplayButton}
        </div>
      </div>
      {display.error === null ? null : <p role="alert">{display.error}</p>}

      <div className={styles.layout}>
        <div className={styles.main}>
          <GmInitiative
            round={table.round}
            combatants={table.combatants}
            currentTurnLabel={table.currentTurnLabel}
            hasCombat={table.hasCombat}
            onNextTurn={table.nextTurn}
            isAdvancing={table.isAdvancing}
            nextTurnBlocked={table.nextTurnBlocked}
            onEndCombat={table.endCombat}
            isEndingCombat={table.isEndingCombat}
            combatError={table.combatError}
            startCombat={
              <StartCombatButton candidates={table.combatCandidates} onStart={table.startCombat} />
            }
          />
          {table.map === null ? (
            <section className="card">
              <p className="note">Aucune carte active. Choisissez-en une dans la préparation.</p>
            </section>
          ) : (
            <div className="card stack">
              <p className="note">
                Les cases grisées et les créatures marquées « caché » ne sont pas visibles des
                joueurs.
              </p>
              <SceneMap
                map={table.map}
                title={table.mapName === null ? 'Carte' : `Carte : ${table.mapName}`}
                textView="none"
                interaction={interaction}
              />
              <details className="calculation">
                <summary>Vue texte de la carte</summary>
                <GmMapText />
              </details>
            </div>
          )}
          <PendingActions
            pending={table.pending}
            busyActionId={table.busyActionId}
            error={table.actionError}
            onApply={table.applyAction}
            onCancel={table.cancelAction}
            onUpdate={table.updateAction}
          />
          <JournalPanel
            groups={table.journal}
            onUndo={table.undoAction}
            busyUndoId={table.busyUndoId}
            undoError={table.undoError}
          />
        </div>
        <div className={styles.side}>
          {table.hasCombat ? (
            <>
              <ActForm
                turnActor={table.turnActor}
                turnNote={table.turnNote}
                actionOptions={table.actionOptions}
                targetOptions={table.targetOptions}
                onPropose={table.proposeAttack}
                isProposing={table.isProposing}
              />
              <div className="card">
                <AddEffectButton
                  targetOptions={table.targetOptions}
                  conditionOptions={table.conditionOptions}
                  damageTypeOptions={table.damageTypeOptions}
                  onAdd={table.addEffect}
                />
              </div>
            </>
          ) : null}
          <DiceRoller dice={table.dice} />
          <GmDocuments
            documents={table.documents}
            onToggleReveal={table.toggleReveal}
            onShow={table.showDocument}
          />
        </div>
      </div>
      {effectTargetId === null ? null : (
        <AddEffectDialog
          initialTargetIds={[effectTargetId]}
          targetOptions={table.targetOptions}
          conditionOptions={table.conditionOptions}
          damageTypeOptions={table.damageTypeOptions}
          onClose={() => setEffectTargetId(null)}
          onAdd={async (draft) => {
            const result = await table.addEffect(draft);
            if (result === null) {
              setEffectTargetId(null);
            }
            return result;
          }}
        />
      )}
    </div>
  );
}
