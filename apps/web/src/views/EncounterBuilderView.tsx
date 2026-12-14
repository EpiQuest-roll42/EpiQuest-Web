import {
  ArrowLeft,
  Circle,
  CircleCheck,
  EyeOff,
  Gauge,
  MapPinned,
  Minus,
  PawPrint,
  Plus,
  Save,
  Swords,
  Trash2,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { Form } from '../components/Form';
import { FormAlert } from '../components/FormAlert';
import { FormDialog } from '../components/FormDialog';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { CHALLENGE_OPTIONS, SIZE_OPTIONS, TYPE_OPTIONS } from '../viewModels/useBestiary';
import {
  useEncounterBuilder,
  type EncounterBuilderState,
  type MapChoice,
} from '../viewModels/useEncounterBuilder';
import pages from './CampaignPages.module.css';
import creation from './CharacterCreationView.module.css';
import styles from './EncounterBuilderView.module.css';
import { PageHeader } from './PageHeader';
import { ConfirmDialog } from './preparation/PlayersSection';

export function EncounterBuilderView() {
  const state = useEncounterBuilder();

  if (state.isLoading || state.error !== null) {
    return (
      <div className={`page ${styles.page}`}>
        <h1 tabIndex={-1}>Rencontre</h1>
        {state.error === null ? (
          <p className="note">Chargement de la rencontre…</p>
        ) : (
          <div className="stack">
            <p role="alert">{state.error}</p>
            <p className={pages.actions}>
              <Button variant="secondary" onClick={state.retry}>
                Réessayer
              </Button>
              <a className="button button--secondary" href={state.backPath}>
                Retour aux rencontres
              </a>
            </p>
          </div>
        )}
      </div>
    );
  }

  return <Builder state={state} />;
}

function Builder({ state }: { state: EncounterBuilderState }) {
  const nameRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);
  const ids = { bestiary: useId(), encounter: useId(), difficulty: useId(), party: useId() };
  const [dialog, setDialog] = useState<'place' | 'delete' | null>(null);

  useEffect(() => {
    if (state.nameError !== null) {
      nameRef.current?.focus();
    }
  }, [state.nameError]);
  useEffect(() => {
    if (state.formError !== null) {
      formErrorRef.current?.focus();
    }
  }, [state.formError]);

  return (
    <div className={`page ${styles.page}`}>
      <PageHeader
        icon={Swords}
        eyebrow="Préparation · Rencontres"
        title={state.isNew ? 'Nouvelle rencontre' : `Rencontre : ${state.name || 'sans nom'}`}
        actions={
          <a className="button button--ghost" href={state.backPath}>
            <ArrowLeft className="button__icon" aria-hidden="true" />
            Retour aux rencontres
          </a>
        }
      />
      <FormAlert ref={formErrorRef} message={state.formError} />

      <div className={styles.layout}>
        <section className={`card stack ${styles.encounter}`} aria-labelledby={ids.encounter}>
          <h2 id={ids.encounter} className={`card__title ${styles.cardTitle}`}>
            <Swords className={styles.titleIcon} aria-hidden="true" />
            La rencontre
          </h2>
          <Form className="stack" onSubmit={state.save}>
            <TextField
              ref={nameRef}
              label="Nom de la rencontre"
              value={state.name}
              onChange={state.setName}
              required
              autoComplete="off"
              help="60 caractères au plus."
              error={state.nameError}
            />
            {state.creatures.length === 0 ? (
              <p className="empty-state">
                Aucune créature : ajoutez-en depuis le bestiaire avec le bouton « + ».
              </p>
            ) : (
              <ul className="row-list" aria-label="Créatures de la rencontre">
                {state.creatures.map((creature) => (
                  <li key={creature.monsterId} className={`row ${styles.creature}`}>
                    <span className="row__main">
                      <span className="row__title">{creature.name}</span>
                      <span className="row__meta">
                        FP {creature.challengeRating} · {creature.xp} chacun
                      </span>
                    </span>
                    <span className={`${creation.counter} ${styles.counter}`}>
                      <Button
                        variant="secondary"
                        icon={Minus}
                        label={`Retirer un ${creature.name}`}
                        className={creation.counterButton}
                        onClick={() => state.changeCount(creature.monsterId, -1)}
                      />
                      <span className={creation.baseValue}>
                        <span aria-hidden="true">{creature.count}</span>
                        <span className="visually-hidden">
                          {creature.count} {creature.name}
                        </span>
                      </span>
                      <Button
                        variant="secondary"
                        icon={Plus}
                        label={`Ajouter un ${creature.name}`}
                        className={creation.counterButton}
                        onClick={() => state.changeCount(creature.monsterId, 1)}
                      />
                    </span>
                    <span className={styles.creatureActions}>
                      <label className={styles.hideToggle}>
                        <input
                          type="checkbox"
                          checked={creature.hidden}
                          onChange={(event) =>
                            state.setHidden(creature.monsterId, event.target.checked)
                          }
                        />
                        <EyeOff aria-hidden="true" className={styles.hideIcon} />
                        Cacher<span className="visually-hidden"> {creature.name} aux joueurs</span>
                      </label>
                      <Button
                        variant="ghost"
                        icon={Trash2}
                        label={`Retirer ${creature.name}`}
                        className={styles.removeButton}
                        onClick={() => state.removeCreature(creature.monsterId)}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {state.creaturesError === null ? null : (
              <p className="field__error" role="alert">
                {state.creaturesError}
              </p>
            )}
            <TextField
              label="Niveaux du groupe"
              value={state.partyLevels}
              onChange={state.setPartyLevels}
              autoComplete="off"
              help={state.partyLevelsHelp}
              error={state.partyLevelsError}
            />
            {state.isDirty ? (
              <p className={`badge badge--warning ${styles.dirty}`}>
                Modifications non enregistrées
              </p>
            ) : null}
            <div className="form-actions">
              <Button type="submit" icon={Save} isLoading={state.isSaving}>
                Enregistrer
              </Button>
              {state.isNew ? null : (
                <>
                  <Button variant="secondary" icon={MapPinned} onClick={() => setDialog('place')}>
                    Placer sur une carte
                  </Button>
                  <Button
                    variant="ghost"
                    icon={Trash2}
                    className={`${styles.removeButton} ${pages.push}`}
                    onClick={() => setDialog('delete')}
                  >
                    Supprimer la rencontre
                  </Button>
                </>
              )}
            </div>
          </Form>
        </section>

        <section className={`card stack ${styles.difficulty}`} aria-labelledby={ids.difficulty}>
          <h2 id={ids.difficulty} className={`card__title ${styles.cardTitle}`}>
            <Gauge className={styles.titleIcon} aria-hidden="true" />
            Difficulté
          </h2>
          {state.difficulty === null ? (
            <p className="empty-state">
              Le serveur calcule la difficulté à l’enregistrement de la rencontre.
            </p>
          ) : (
            <>
              <p className={styles.rating} data-rating={state.difficulty.rating}>
                {state.difficulty.label}
              </p>
              <div className={styles.gauge} aria-hidden="true">
                <span
                  className={styles.gaugeFill}
                  data-rating={state.difficulty.rating}
                  style={{ width: `${state.difficulty.gaugePercent}%` }}
                />
                {state.difficulty.thresholds.map((threshold) => (
                  <span
                    key={threshold.rating}
                    className={styles.gaugeMark}
                    style={{ left: `${threshold.position}%` }}
                  />
                ))}
              </div>
              <dl className={styles.totals}>
                <div>
                  <dt>PX total</dt>
                  <dd>{state.difficulty.totalXp}</dd>
                </div>
                <div>
                  <dt>PX ajustés</dt>
                  <dd>{state.difficulty.adjustedXp}</dd>
                </div>
                <div>
                  <dt>Groupe</dt>
                  <dd>{state.difficulty.partySize}</dd>
                </div>
              </dl>
              <ol className={styles.thresholds} aria-label="Seuils de difficulté">
                {state.difficulty.thresholds.map((threshold) => (
                  <li
                    key={threshold.rating}
                    className={threshold.reached ? styles.reached : styles.threshold}
                  >
                    {threshold.reached ? (
                      <CircleCheck className={styles.thresholdIcon} aria-hidden="true" />
                    ) : (
                      <Circle className={styles.thresholdIcon} aria-hidden="true" />
                    )}
                    <span>{threshold.label}</span>
                    <span>{threshold.xp}</span>
                    <span className="note">{threshold.reached ? 'atteint' : 'non atteint'}</span>
                  </li>
                ))}
              </ol>
              {state.isDirty ? (
                <p className="note">
                  Calcul de la dernière version enregistrée : enregistrez pour le mettre à jour.
                </p>
              ) : null}
            </>
          )}
        </section>

        <section className={`card stack ${styles.bestiary}`} aria-labelledby={ids.bestiary}>
          <h2 id={ids.bestiary} className={`card__title ${styles.cardTitle}`}>
            <PawPrint className={styles.titleIcon} aria-hidden="true" />
            Bestiaire
          </h2>
          <TextField
            label="Rechercher une créature"
            type="search"
            value={state.bestiary.search}
            onChange={state.bestiary.setSearch}
            autoComplete="off"
          />
          <div className={styles.filters}>
            <SelectField
              label="Facteur de puissance"
              value={state.bestiary.challenge}
              options={CHALLENGE_OPTIONS}
              onChange={state.bestiary.setChallenge}
            />
            <SelectField
              label="Type"
              value={state.bestiary.type}
              options={TYPE_OPTIONS}
              onChange={state.bestiary.setType}
            />
            <SelectField
              label="Taille"
              value={state.bestiary.size}
              options={SIZE_OPTIONS}
              onChange={state.bestiary.setSize}
            />
          </div>
          {state.bestiary.isLoading ? <p className="note">Chargement du bestiaire…</p> : null}
          {state.bestiary.error === null ? null : <p role="alert">{state.bestiary.error}</p>}
          <ul className={`row-list ${styles.results}`} aria-label="Créatures trouvées">
            {state.bestiary.results.map((result) => (
              <li key={result.id} className="row row--interactive">
                <span className="row__main">
                  <span className="row__title">{result.name}</span>
                  <span className="row__meta">
                    FP {result.challengeRating} · {result.xpLabel}
                  </span>
                </span>
                <Button
                  variant="secondary"
                  icon={Plus}
                  label={`Ajouter ${result.name}`}
                  onClick={() => state.addCreature(result.id)}
                />
              </li>
            ))}
          </ul>
          {state.bestiary.attribution === null ? null : (
            <p className="note">
              Créatures : {state.bestiary.attribution.sourceDocument},{' '}
              <a href={state.bestiary.attribution.licenseUrl} rel="license noreferrer">
                {state.bestiary.attribution.license}
              </a>
              .
            </p>
          )}
        </section>
      </div>

      {dialog === 'place' ? (
        <PlaceDialog
          mapChoices={state.mapChoices}
          onClose={() => setDialog(null)}
          onPlace={async (mapId, method) => {
            const message = await state.place(mapId, method);
            if (message === null) {
              setDialog(null);
            }
            return message;
          }}
        />
      ) : null}
      {dialog === 'delete' ? (
        <ConfirmDialog
          title="Supprimer la rencontre"
          text="La rencontre sera supprimée. Les pions déjà placés restent sur la carte."
          submitLabel="Supprimer"
          onClose={() => setDialog(null)}
          onConfirm={state.remove}
        />
      ) : null}
    </div>
  );
}

function PlaceDialog({
  mapChoices,
  onClose,
  onPlace,
}: {
  mapChoices: readonly MapChoice[];
  onClose: () => void;
  onPlace: (mapId: string, method: 'average' | 'roll') => Promise<string | null>;
}) {
  const [mapId, setMapId] = useState(mapChoices[0]?.value ?? '');
  const [method, setMethod] = useState<'average' | 'roll'>('average');
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const selectRef = useRef<HTMLSelectElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  return (
    <FormDialog
      title="Placer sur une carte"
      description="Chaque créature devient un pion. Les créatures cachées restent invisibles pour les joueurs."
      onClose={onClose}
      initialFocus={selectRef}
      formError={
        error ?? (mapChoices.length === 0 ? 'Aucune carte active dans cette campagne.' : null)
      }
      formErrorRef={errorRef}
      submitLabel="Placer les pions"
      isPending={isPending}
      onSubmit={() => {
        if (mapId === '') {
          return;
        }
        setIsPending(true);
        void onPlace(mapId, method).then((message) => {
          setIsPending(false);
          setError(message);
          if (message !== null) {
            errorRef.current?.focus();
          }
        });
      }}
    >
      <SelectField
        ref={selectRef}
        label="Carte"
        value={mapId}
        options={mapChoices}
        onChange={setMapId}
      />
      <fieldset className="choice-group">
        <legend className="choice-group__legend">Points de vie des créatures</legend>
        <div className="choice-group__options">
          <label className="choice-group__option">
            <input
              type="radio"
              name="hitPointMethod"
              checked={method === 'average'}
              onChange={() => setMethod('average')}
            />
            Valeur moyenne
          </label>
          <label className="choice-group__option">
            <input
              type="radio"
              name="hitPointMethod"
              checked={method === 'roll'}
              onChange={() => setMethod('roll')}
            />
            Jet du serveur
          </label>
        </div>
      </fieldset>
    </FormDialog>
  );
}
