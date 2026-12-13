import { ChevronRight, Map, Plus } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { FormDialog } from '../../components/FormDialog';
import { TextField } from '../../components/TextField';
import { GRID_TYPE_LABELS, useMapList, type CreateMapFormState } from '../../viewModels/useMapList';
import styles from '../CampaignPages.module.css';

export function MapsSection() {
  const state = useMapList();
  const titleId = useId();
  const [isCreating, setIsCreating] = useState(false);

  return (
    <section className="card stack" aria-labelledby={titleId}>
      <div className="card__header">
        <h2 id={titleId} className="card__title">
          Cartes de la campagne
        </h2>
        <Button
          icon={Plus}
          onClick={() => {
            state.create.reset();
            setIsCreating(true);
          }}
        >
          Créer une carte
        </Button>
      </div>
      {state.isLoading ? <p className="note">Chargement des cartes…</p> : null}
      {state.error === null ? null : (
        <div className="stack">
          <p role="alert">{state.error}</p>
          <Button variant="secondary" onClick={state.retry}>
            Réessayer
          </Button>
        </div>
      )}
      {!state.isLoading && state.error === null && state.items.length === 0 ? (
        <p className="empty-state">Aucune carte pour le moment.</p>
      ) : null}
      {state.items.length === 0 ? null : (
        <ul className="row-list" aria-labelledby={titleId}>
          {state.items.map((item) => (
            <li key={item.id} className="row row--interactive">
              <Map className={styles.rowIcon} aria-hidden="true" />
              <span className="row__main">
                <a className={`row__title ${styles.rowLink}`} href={item.path}>
                  {item.name}
                </a>
                <span className="row__meta">{item.details}</span>
              </span>
              <ChevronRight className={styles.rowIcon} aria-hidden="true" />
            </li>
          ))}
        </ul>
      )}
      {isCreating ? (
        <CreateMapDialog form={state.create} onClose={() => setIsCreating(false)} />
      ) : null}
    </section>
  );
}

function CreateMapDialog({ form, onClose }: { form: CreateMapFormState; onClose: () => void }) {
  const nameRef = useRef<HTMLInputElement>(null);
  const colsRef = useRef<HTMLInputElement>(null);
  const rowsRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (form.nameError !== null) {
      nameRef.current?.focus();
    } else if (form.colsError !== null) {
      colsRef.current?.focus();
    } else if (form.rowsError !== null) {
      rowsRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focus moves only after a submit, not while typing
  }, [form.attempt]);
  useEffect(() => {
    if (form.formError !== null) {
      errorRef.current?.focus();
    }
  }, [form.formError]);

  return (
    <FormDialog
      title="Créer une carte"
      description="Une case vaut 1,5 m, diagonales comprises."
      onClose={() => {
        if (!form.isPending) {
          onClose();
        }
      }}
      initialFocus={nameRef}
      formError={form.formError}
      formErrorRef={errorRef}
      submitLabel="Créer la carte"
      isPending={form.isPending}
      onSubmit={form.submit}
    >
      <TextField
        ref={nameRef}
        label="Nom de la carte"
        value={form.name}
        onChange={form.setName}
        required
        autoComplete="off"
        help="60 caractères au plus."
        error={form.nameError}
      />
      <fieldset className="choice-group">
        <legend className="choice-group__legend">Grille</legend>
        <div className="choice-group__options">
          {(['square', 'hex'] as const).map((gridType) => (
            <label key={gridType} className="choice-group__option">
              <input
                type="radio"
                name="gridType"
                checked={form.gridType === gridType}
                onChange={() => form.setGridType(gridType)}
              />
              {GRID_TYPE_LABELS[gridType]}
            </label>
          ))}
        </div>
        <p className="field__help">Murs et portes : seulement sur une grille carrée.</p>
      </fieldset>
      <TextField
        ref={colsRef}
        label="Colonnes"
        value={form.cols}
        onChange={form.setCols}
        required
        inputMode="numeric"
        autoComplete="off"
        help="De 1 à 100."
        error={form.colsError}
      />
      <TextField
        ref={rowsRef}
        label="Lignes"
        value={form.rows}
        onChange={form.setRows}
        required
        inputMode="numeric"
        autoComplete="off"
        help="De 1 à 100."
        error={form.rowsError}
      />
    </FormDialog>
  );
}
