import {
  Ban,
  Dices,
  DoorOpen,
  Flag,
  FlagOff,
  Footprints,
  Hourglass,
  PencilLine,
  Swords,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import { useId } from 'react';
import { Button } from '../../components/Button';
import type { JournalGroup, JournalKind, JournalLine } from '../../viewModels/journal';
import styles from './Table.module.css';

const KIND_ICONS: Record<JournalKind, LucideIcon> = {
  roll: Dices,
  turn: Hourglass,
  combatStart: Flag,
  combatEnd: FlagOff,
  action: Swords,
  turnEffect: Hourglass,
  undone: Undo2,
  cancelled: Ban,
  move: Footprints,
  door: DoorOpen,
  correction: PencilLine,
};

function JournalEntry({
  line,
  textId,
  onUndo,
  busyUndoId,
}: {
  line: JournalLine;
  textId: string;
  onUndo?: (actionId: string) => void;
  busyUndoId: string | null;
}) {
  const Icon = KIND_ICONS[line.kind];
  return (
    <li className={styles.journalLine} data-kind={line.kind}>
      <Icon className={styles.journalIcon} aria-hidden="true" size="1.25em" />
      <div id={textId} className={styles.journalText}>
        <p className={styles.journalTitle}>
          {line.title}
          {line.gmOnly ? (
            <>
              {' '}
              <span className="badge badge--warning">MJ seulement</span>
            </>
          ) : null}
        </p>
        {line.details.length === 0 ? null : (
          <ul className={styles.journalDetails}>
            {line.details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        )}
      </div>
      <time className={styles.journalTime} dateTime={line.dateTime}>
        {line.time}
      </time>
      {onUndo === undefined || line.undoActionId === null ? null : (
        <Button
          variant="secondary"
          className={styles.journalUndo}
          aria-describedby={textId}
          isLoading={busyUndoId === line.undoActionId}
          onClick={() => {
            if (line.undoActionId !== null) {
              onUndo(line.undoActionId);
            }
          }}
        >
          Défaire
        </Button>
      )}
    </li>
  );
}

export function JournalPanel({
  groups,
  title = 'Journal de la partie',
  emptyText = 'Rien pour le moment dans cette séance.',
  onUndo,
  busyUndoId = null,
  undoError = null,
}: {
  groups: readonly JournalGroup[];
  title?: string;
  emptyText?: string;
  onUndo?: (actionId: string) => void;
  busyUndoId?: string | null;
  undoError?: string | null;
}) {
  const titleId = useId();
  return (
    <section className={`card stack ${styles.panel}`} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.panelTitle}>
        {title}
      </h2>
      {undoError === null ? null : <p role="alert">{undoError}</p>}
      {groups.length === 0 ? (
        <p className="note">{emptyText}</p>
      ) : (
        <div className={styles.journal} role="group" aria-labelledby={titleId} tabIndex={0}>
          {groups.map((group) => {
            const groupId = `${titleId}-${group.key}`;
            return (
              <div key={group.key} className={styles.journalGroup}>
                <h3 id={groupId} className={styles.journalGroupTitle}>
                  <span>{group.title}</span>
                  {group.time === null || group.dateTime === null ? null : (
                    <time className={styles.journalTime} dateTime={group.dateTime}>
                      {group.time}
                    </time>
                  )}
                </h3>
                {group.lines.length === 0 ? (
                  <p className={styles.journalEmpty}>Aucun événement pendant ce tour.</p>
                ) : (
                  <ol className={styles.journalLines} aria-labelledby={groupId}>
                    {group.lines.map((line) => (
                      <JournalEntry
                        key={line.key}
                        line={line}
                        textId={`${titleId}-${line.key}-texte`}
                        onUndo={onUndo}
                        busyUndoId={busyUndoId}
                      />
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
