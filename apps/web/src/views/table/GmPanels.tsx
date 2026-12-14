import { useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { Form } from '../../components/Form';
import { FormDialog } from '../../components/FormDialog';
import { SelectField } from '../../components/SelectField';
import { TextAreaField } from '../../components/TextAreaField';
import { TextField } from '../../components/TextField';
import type {
  ActOption,
  EffectDraft,
  EffectField,
  EffectResult,
  EffectTrigger,
  GameMasterTableState,
  GmCombatant,
  GmDocumentView,
  PendingActionView,
} from '../../viewModels/useGameMasterTable';
import styles from './Table.module.css';

export function GmInitiative({
  round,
  combatants,
  currentTurnLabel,
  hasCombat,
  onNextTurn,
  isAdvancing,
  nextTurnBlocked,
  onEndCombat,
  isEndingCombat,
  combatError,
  startCombat,
}: {
  round: number | null;
  combatants: readonly GmCombatant[];
  currentTurnLabel: string | null;
  hasCombat: boolean;
  onNextTurn: () => void;
  isAdvancing: boolean;
  nextTurnBlocked: string | null;
  onEndCombat: () => void;
  isEndingCombat: boolean;
  combatError: string | null;
  startCombat: ReactNode;
}) {
  const titleId = useId();
  const blockedId = useId();
  return (
    <section className={`card stack ${styles.panel}`} aria-labelledby={titleId}>
      <div className={styles.panelHeader}>
        <h2 id={titleId} className={styles.panelTitle}>
          Initiative{round === null ? '' : ` · Round ${round}`}
        </h2>
        {hasCombat ? (
          <div className={styles.panelActions}>
            <Button
              variant="secondary"
              isLoading={isAdvancing}
              onClick={onNextTurn}
              aria-describedby={nextTurnBlocked === null ? undefined : blockedId}
            >
              Tour suivant
            </Button>
            <Button variant="danger" isLoading={isEndingCombat} onClick={onEndCombat}>
              Terminer le combat
            </Button>
          </div>
        ) : null}
      </div>
      {combatError === null ? null : <p role="alert">{combatError}</p>}
      {hasCombat && nextTurnBlocked !== null ? (
        <p id={blockedId} className="note">
          {nextTurnBlocked}
        </p>
      ) : null}
      {!hasCombat ? (
        <>
          <p className="note">Aucun combat en cours.</p>
          {startCombat}
        </>
      ) : (
        <>
          {currentTurnLabel === null ? null : <p>{currentTurnLabel}</p>}
          <ol className={styles.initiative} aria-labelledby={titleId}>
            {combatants.map((combatant) => (
              <li
                key={combatant.combatantId}
                className={styles.initiativeItem}
                aria-current={combatant.isCurrent ? 'step' : undefined}
              >
                <span className={styles.initiativeMeta}>Initiative {combatant.initiative}</span>
                <span className={styles.initiativeName}>{combatant.name}</span>
                <span className={styles.initiativeMeta}>
                  CA {combatant.armorClass} ·{' '}
                  <span aria-hidden="true">PV {combatant.hitPoints}</span>
                  <span className="visually-hidden">{combatant.hitPointsLabel}</span>
                </span>
                {combatant.isCurrent ? (
                  <span className="badge badge--success">Son tour</span>
                ) : null}
                {combatant.hidden ? <span className="badge">Caché aux joueurs</span> : null}
                {combatant.effects.length === 0 ? null : (
                  <ul className={styles.effects} aria-label={`Effets sur ${combatant.name}`}>
                    {combatant.effects.map((effect) => (
                      <li key={effect.id} className="badge badge--warning">
                        {effect.label}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

export function PendingActions({
  pending,
  busyActionId,
  error,
  onApply,
  onCancel,
  onUpdate,
}: {
  pending: readonly PendingActionView[];
  busyActionId: string | null;
  error: string | null;
  onApply: (actionId: string) => void;
  onCancel: (actionId: string) => void;
  onUpdate: GameMasterTableState['updateAction'];
}) {
  const titleId = useId();
  const [editing, setEditing] = useState<PendingActionView | null>(null);
  return (
    <section className={`card stack ${styles.panel}`} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.panelTitle}>
        Actions en attente de validation
      </h2>
      {error === null ? null : <p role="alert">{error}</p>}
      {pending.length === 0 ? (
        <p className="note">
          Aucune action à valider. Les actions proposées apparaissent ici avant d'être appliquées.
        </p>
      ) : (
        <ul className={styles.documents}>
          {pending.map((action) => (
            <li key={action.id} className={styles.document}>
              <h3 id={`${action.id}-titre`} className={styles.subTitle}>
                {action.title}
              </h3>
              {action.targets.map((target) => (
                <div key={target.combatantId} className="stack">
                  <p className={styles.initiativeName}>
                    {target.name}
                    {target.included ? '' : ' (exclu)'}
                  </p>
                  <ul className={styles.list}>
                    {target.lines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <div className={styles.actions}>
                <Button
                  isLoading={busyActionId === action.id}
                  onClick={() => onApply(action.id)}
                  aria-describedby={`${action.id}-titre`}
                >
                  Appliquer
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setEditing(action)}
                  aria-describedby={`${action.id}-titre`}
                >
                  Modifier
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => onCancel(action.id)}
                  aria-describedby={`${action.id}-titre`}
                >
                  Annuler
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing === null ? null : (
        <EditActionDialog
          action={editing}
          onClose={() => setEditing(null)}
          onSave={async (targets) => {
            const message = await onUpdate(editing.id, targets);
            if (message === null) {
              setEditing(null);
            }
            return message;
          }}
        />
      )}
    </section>
  );
}

function EditActionDialog({
  action,
  onClose,
  onSave,
}: {
  action: PendingActionView;
  onClose: () => void;
  onSave: (
    targets: { combatantId: string; included: boolean; damage: string }[],
  ) => Promise<string | null>;
}) {
  const [targets, setTargets] = useState(
    action.targets.map(({ combatantId, included, damage }) => ({
      combatantId,
      included,
      damage: String(damage),
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  const update = (index: number, patch: Partial<(typeof targets)[number]>) => {
    setTargets((current) =>
      current.map((target, position) => (position === index ? { ...target, ...patch } : target)),
    );
  };

  return (
    <FormDialog
      title={`Modifier : ${action.title}`}
      description="Ajustez les dégâts ou retirez une cible avant d'appliquer l'action."
      onClose={onClose}
      initialFocus={firstFieldRef}
      formError={error}
      formErrorRef={errorRef}
      submitLabel="Enregistrer la modification"
      isPending={isPending}
      onSubmit={() => {
        setIsPending(true);
        void onSave(targets).then((message) => {
          setIsPending(false);
          setError(message);
          if (message !== null) {
            errorRef.current?.focus();
          }
        });
      }}
    >
      {action.targets.map((target, index) => (
        <fieldset key={target.combatantId} className="choice-group">
          <legend className="choice-group__legend">{target.name}</legend>
          <TextField
            ref={index === 0 ? firstFieldRef : undefined}
            label={`Dégâts infligés à ${target.name}`}
            value={targets[index]?.damage ?? ''}
            onChange={(damage) => update(index, { damage })}
            inputMode="numeric"
            autoComplete="off"
          />
          <label className="choice-group__option">
            <input
              type="checkbox"
              checked={targets[index]?.included ?? true}
              onChange={(event) => update(index, { included: event.target.checked })}
            />
            Inclure {target.name} dans l'action
          </label>
        </fieldset>
      ))}
    </FormDialog>
  );
}

function AttackForm({
  titleId,
  actorId,
  actionOptions,
  targetOptions,
  onPropose,
  isProposing,
}: {
  titleId: string;
  actorId: string;
  actionOptions: (actorId: string) => ActOption[];
  targetOptions: readonly ActOption[];
  onPropose: (actorId: string, actionKey: string, targetId: string) => void;
  isProposing: boolean;
}) {
  const [actionKey, setActionKey] = useState('');
  const [targetId, setTargetId] = useState('');
  const actions = actionOptions(actorId);
  const action = actions.some(({ value }) => value === actionKey)
    ? actionKey
    : (actions[0]?.value ?? '');
  const targets = targetOptions.filter(({ value }) => value !== actorId);
  const target = targets.some(({ value }) => value === targetId)
    ? targetId
    : (targets[0]?.value ?? '');

  return (
    <Form
      className="stack"
      aria-labelledby={titleId}
      onSubmit={() => {
        if (action !== '' && target !== '') {
          onPropose(actorId, action, target);
        }
      }}
    >
      {actions.length === 0 ? (
        <p className="note">Aucune attaque possible décrite dans le SRD pour cette créature.</p>
      ) : (
        <>
          <SelectField label="Action" value={action} options={actions} onChange={setActionKey} />
          <SelectField label="Cible" value={target} options={targets} onChange={setTargetId} />
          <Button type="submit" isLoading={isProposing}>
            Proposer l'action
          </Button>
        </>
      )}
    </Form>
  );
}

export function ActForm({
  turnActor,
  turnNote,
  actionOptions,
  targetOptions,
  onPropose,
  isProposing,
}: {
  turnActor: ActOption | null;
  turnNote: string | null;
  actionOptions: (actorId: string) => ActOption[];
  targetOptions: readonly ActOption[];
  onPropose: (actorId: string, actionKey: string, targetId: string) => void;
  isProposing: boolean;
}) {
  const titleId = useId();
  const turnId = useId();

  return (
    <section className={`card stack ${styles.panel}`} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.panelTitle}>
        Faire agir une créature
      </h2>
      <p className="field__help">
        Le serveur lance les dés. L'action attend ensuite votre validation.
      </p>
      {turnActor === null ? (
        <p className="note">{turnNote ?? 'Aucun combattant n’a la main.'}</p>
      ) : (
        <>
          <h3 id={turnId} className={styles.subTitle}>
            Tour de {turnActor.label}
          </h3>
          <AttackForm
            key={turnActor.value}
            titleId={turnId}
            actorId={turnActor.value}
            actionOptions={actionOptions}
            targetOptions={targetOptions}
            onPropose={onPropose}
            isProposing={isProposing}
          />
        </>
      )}
    </section>
  );
}

export function AddEffectButton({
  targetOptions,
  conditionOptions,
  damageTypeOptions,
  onAdd,
}: {
  targetOptions: readonly ActOption[];
  conditionOptions: readonly ActOption[];
  damageTypeOptions: readonly ActOption[];
  onAdd: (draft: EffectDraft) => Promise<EffectResult | null>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  if (targetOptions.length === 0) {
    return null;
  }
  return (
    <>
      <Button variant="secondary" onClick={() => setIsOpen(true)}>
        Ajouter un effet
      </Button>
      {isOpen ? (
        <AddEffectDialog
          targetOptions={targetOptions}
          conditionOptions={conditionOptions}
          damageTypeOptions={damageTypeOptions}
          onClose={() => setIsOpen(false)}
          onAdd={async (draft) => {
            const result = await onAdd(draft);
            if (result === null) {
              setIsOpen(false);
            }
            return result;
          }}
        />
      ) : null}
    </>
  );
}

const TRIGGER_OPTIONS: { value: EffectTrigger; label: string }[] = [
  { value: 'none', label: 'Aucun' },
  { value: 'startOfTurn', label: 'Début du tour de la cible' },
  { value: 'endOfTurn', label: 'Fin du tour de la cible' },
];

export function AddEffectDialog({
  targetOptions,
  conditionOptions,
  damageTypeOptions,
  onClose,
  onAdd,
  initialTargetIds = [],
}: {
  initialTargetIds?: readonly string[];
  targetOptions: readonly ActOption[];
  conditionOptions: readonly ActOption[];
  damageTypeOptions: readonly ActOption[];
  onClose: () => void;
  onAdd: (draft: EffectDraft) => Promise<EffectResult | null>;
}) {
  const [draft, setDraft] = useState<EffectDraft>({
    targetIds: [...initialTargetIds],
    kind: 'condition',
    condition: '',
    name: '',
    description: '',
    trigger: 'none',
    dice: '',
    damageType: '',
    rounds: '',
    hiddenFromPlayers: false,
  });
  const [result, setResult] = useState<EffectResult | null>(null);
  const [isPending, setIsPending] = useState(false);
  const ids = { targets: useId(), targetsError: useId(), condition: useId() };
  const targetsRef = useRef<HTMLInputElement>(null);
  const conditionRef = useRef<HTMLSelectElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const diceRef = useRef<HTMLInputElement>(null);
  const roundsRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);
  const focusError = (field: EffectField | null) => {
    const target = {
      targets: targetsRef,
      condition: conditionRef,
      name: nameRef,
      description: descriptionRef,
      dice: diceRef,
      rounds: roundsRef,
    };
    (field === null ? formErrorRef : target[field]).current?.focus();
  };
  const errorOf = (field: EffectField) => (result?.field === field ? result.message : null);
  const update = (change: Partial<EffectDraft>) => {
    setDraft((current) => ({ ...current, ...change }));
    setResult(null);
  };

  return (
    <FormDialog
      title="Ajouter un effet"
      description="L'effet est proposé comme une action : il s'applique après votre validation."
      onClose={onClose}
      initialFocus={targetsRef}
      formError={result !== null && result.field === null ? result.message : null}
      formErrorRef={formErrorRef}
      submitLabel="Appliquer l'effet"
      isPending={isPending}
      onSubmit={() => {
        setIsPending(true);
        void onAdd(draft).then((next) => {
          setIsPending(false);
          setResult(next);
          if (next !== null) {
            focusError(next.field);
          }
        });
      }}
    >
      <fieldset
        className="choice-group"
        aria-describedby={errorOf('targets') === null ? undefined : ids.targetsError}
      >
        <legend className="choice-group__legend">Cibles</legend>
        <div className="choice-group__options">
          {targetOptions.map((option, index) => (
            <label key={option.value} className="choice-group__option">
              <input
                ref={index === 0 ? targetsRef : undefined}
                type="checkbox"
                checked={draft.targetIds.includes(option.value)}
                onChange={(event) =>
                  update({
                    targetIds: event.target.checked
                      ? [...draft.targetIds, option.value]
                      : draft.targetIds.filter((id) => id !== option.value),
                  })
                }
              />
              {option.label}
            </label>
          ))}
        </div>
        {errorOf('targets') === null ? null : (
          <p id={ids.targetsError} className="field__error">
            {errorOf('targets')}
          </p>
        )}
      </fieldset>
      <fieldset className="choice-group">
        <legend className="choice-group__legend">Effet</legend>
        <div className="choice-group__options">
          <label className="choice-group__option">
            <input
              type="radio"
              name="effectKind"
              checked={draft.kind === 'condition'}
              onChange={() => update({ kind: 'condition' })}
            />
            Un état du SRD
          </label>
          <label className="choice-group__option">
            <input
              type="radio"
              name="effectKind"
              checked={draft.kind === 'free'}
              onChange={() => update({ kind: 'free' })}
            />
            Un effet libre
          </label>
        </div>
      </fieldset>
      {draft.kind === 'condition' ? (
        <div className="stack">
          <SelectField
            ref={conditionRef}
            label="État"
            value={draft.condition}
            options={[{ value: '', label: 'Choisir un état' }, ...conditionOptions]}
            onChange={(condition) => update({ condition })}
          />
          {errorOf('condition') === null ? null : (
            <p id={ids.condition} className="field__error">
              {errorOf('condition')}
            </p>
          )}
        </div>
      ) : (
        <>
          <TextField
            ref={nameRef}
            label="Nom de l'effet"
            value={draft.name}
            onChange={(name) => update({ name })}
            required
            autoComplete="off"
            help="60 caractères au plus, par exemple « En feu »."
            error={errorOf('name')}
          />
          <TextAreaField
            ref={descriptionRef}
            label="Description"
            value={draft.description}
            onChange={(description) => update({ description })}
            help="500 caractères au plus."
            error={errorOf('description')}
          />
          <SelectField
            label="Déclenchement"
            value={draft.trigger}
            options={TRIGGER_OPTIONS}
            onChange={(trigger) => update({ trigger: trigger as EffectTrigger })}
          />
          <TextField
            ref={diceRef}
            label="Dés"
            value={draft.dice}
            onChange={(dice) => update({ dice })}
            autoComplete="off"
            help="Par exemple 1d4, lancés par le serveur à chaque déclenchement."
            error={errorOf('dice')}
          />
          <SelectField
            label="Type de dégâts"
            value={draft.damageType}
            options={[{ value: '', label: 'Aucun' }, ...damageTypeOptions]}
            onChange={(damageType) => update({ damageType })}
          />
        </>
      )}
      <TextField
        ref={roundsRef}
        label="Durée en rounds"
        help="Laissez vide pour un effet sans durée."
        value={draft.rounds}
        onChange={(rounds) => update({ rounds })}
        inputMode="numeric"
        autoComplete="off"
        error={errorOf('rounds')}
      />
      <label className="choice-group__option">
        <input
          type="checkbox"
          checked={draft.hiddenFromPlayers}
          onChange={(event) => update({ hiddenFromPlayers: event.target.checked })}
        />
        Cacher cet effet aux joueurs
      </label>
    </FormDialog>
  );
}

export function GmDocuments({
  documents,
  onToggleReveal,
  onShow,
}: {
  documents: readonly GmDocumentView[];
  onToggleReveal: (documentId: string) => void;
  onShow: (documentId: string | null) => void;
}) {
  const titleId = useId();
  const shown = documents.find(({ isShown }) => isShown);
  return (
    <section className={`card stack ${styles.panel}`} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.panelTitle}>
        Documents
      </h2>
      {documents.length === 0 ? (
        <p className="note">Aucun document préparé pour cette campagne.</p>
      ) : (
        <ul className={styles.documents}>
          {documents.map((document) => (
            <li key={document.id} className={styles.document}>
              <h3 id={`${document.id}-titre`} className={styles.subTitle}>
                {document.title}
              </h3>
              <p className={styles.journalTime}>
                {document.revealed ? 'Révélé aux joueurs' : 'Caché aux joueurs'}
                {document.isShown ? " · affiché sur l'écran de table" : ''}
              </p>
              {document.gmNotes === '' ? null : (
                <p className={styles.documentBody}>
                  <span className={styles.statLabel}>Notes MJ : </span>
                  {document.gmNotes}
                </p>
              )}
              <div className={styles.actions}>
                <Button
                  variant="secondary"
                  onClick={() => onToggleReveal(document.id)}
                  aria-describedby={`${document.id}-titre`}
                >
                  {document.revealed ? 'Cacher' : 'Révéler'}
                </Button>
                {document.revealed && !document.isShown ? (
                  <Button
                    variant="secondary"
                    onClick={() => onShow(document.id)}
                    aria-describedby={`${document.id}-titre`}
                  >
                    Afficher sur l'écran de table
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {shown === undefined ? null : (
        <Button variant="secondary" onClick={() => onShow(null)}>
          Retirer le document de l'écran de table
        </Button>
      )}
    </section>
  );
}
