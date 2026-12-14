import { useEffect, useId, useRef, useState, type Ref } from 'react';
import { PawPrint, ScrollText } from 'lucide-react';
import { Button } from '../components/Button';
import { DetailList } from '../components/DetailList';
import { Form } from '../components/Form';
import { FormDialog } from '../components/FormDialog';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import type { MonsterSheet, MonsterSheetEntry } from '../viewModels/monsterSheet';
import {
  ADD_TO_ENCOUNTER_NAME_REQUIRED,
  ADD_TO_ENCOUNTER_NAME_TOO_LONG,
  useAddToEncounter,
  type AddToEncounterState,
} from '../viewModels/useAddToEncounter';
import {
  CHALLENGE_OPTIONS,
  SEARCH_MAX_LENGTH,
  SIZE_OPTIONS,
  TYPE_OPTIONS,
  NO_MONSTER_MESSAGE,
  useBestiary,
} from '../viewModels/useBestiary';
import styles from './BestiaryView.module.css';
import { PageHeader } from './PageHeader';

function SheetEntries({ title, entries }: { title: string; entries: MonsterSheetEntry[] }) {
  const titleId = useId();
  if (entries.length === 0) {
    return null;
  }
  return (
    <section className={styles.entries} aria-labelledby={titleId}>
      <h3 id={titleId} className={styles.entriesTitle}>
        {title}
      </h3>
      {entries.map(({ key, name, text }) => (
        <div key={key} className={styles.entry}>
          <p>
            <strong>{name}.</strong> {text[0]}
          </p>
          {text.slice(1).map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      ))}
    </section>
  );
}

function MonsterSheetContent({
  sheet,
  headingRef,
}: {
  sheet: MonsterSheet;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const legendaryTitleId = useId();
  const descriptionTitleId = useId();

  return (
    <article className="stack" aria-labelledby={`${sheet.id}-titre`}>
      <div>
        <h2 id={`${sheet.id}-titre`} ref={headingRef} className={styles.sheetTitle} tabIndex={-1}>
          {sheet.name}
        </h2>
        <p className={styles.identity}>{sheet.identity}</p>
      </div>

      <DetailList details={sheet.combat} />

      <dl className={styles.abilities}>
        {sheet.abilities.map(({ code, label, score, modifier }) => (
          <div key={code} className={styles.ability}>
            <dt>{label}</dt>
            <dd>
              {score} ({modifier})
            </dd>
          </div>
        ))}
      </dl>

      <DetailList details={sheet.details} />

      <SheetEntries title="Capacités" entries={sheet.traits} />
      <SheetEntries title="Actions" entries={sheet.actions} />
      <SheetEntries title="Réactions" entries={sheet.reactions} />

      {sheet.legendaryActions === null ? null : (
        <section className={styles.entries} aria-labelledby={legendaryTitleId}>
          <h3 id={legendaryTitleId} className={styles.entriesTitle}>
            Actions légendaires
          </h3>
          <p>{sheet.legendaryActions.intro}</p>
          {sheet.legendaryActions.actions.map(({ key, name, text }) => (
            <div key={key} className={styles.entry}>
              <p>
                <strong>{name}.</strong> {text[0]}
              </p>
            </div>
          ))}
        </section>
      )}

      {sheet.description.length === 0 ? null : (
        <section className={styles.entries} aria-labelledby={descriptionTitleId}>
          <h3 id={descriptionTitleId} className={styles.entriesTitle}>
            Description
          </h3>
          {sheet.description.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>
      )}
    </article>
  );
}

export function BestiaryView() {
  const {
    search,
    setSearch,
    applySearch,
    type,
    setType,
    size,
    setSize,
    challenge,
    setChallenge,
    hasFilters,
    resetFilters,
    results,
    isLoading,
    isUpdating,
    error,
    retry,
    hasMore,
    isLoadingMore,
    loadMoreError,
    loadMore,
    selectedId,
    select,
    sheet,
    isSheetLoading,
    sheetError,
    retrySheet,
    attribution,
  } = useBestiary();
  const sheetHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusSheetWhenShown = useRef(false);
  const searchTitleId = useId();
  const resultsTitleId = useId();
  const sheetRegionId = useId();
  const showResults = !isLoading && error === null;

  useEffect(() => {
    if (focusSheetWhenShown.current && sheet !== null && sheet.id === selectedId) {
      focusSheetWhenShown.current = false;
      sheetHeadingRef.current?.focus();
    }
  }, [sheet, selectedId]);

  function showMonster(monsterId: string) {
    if (monsterId === selectedId && sheet?.id === monsterId) {
      sheetHeadingRef.current?.focus();
      return;
    }
    focusSheetWhenShown.current = true;
    select(monsterId);
  }

  return (
    <div className={`page ${styles.page}`}>
      <PageHeader
        icon={PawPrint}
        title="Bestiaire"
        description="Les créatures du SRD 5.1 : leurs statistiques, leurs capacités et leurs attaques."
      />

      <section className={`card ${styles.search}`} aria-labelledby={searchTitleId}>
        <h2 id={searchTitleId} className="visually-hidden">
          Rechercher une créature
        </h2>
        <Form
          className={styles.searchForm}
          role="search"
          aria-labelledby={searchTitleId}
          onSubmit={applySearch}
        >
          <TextField
            type="search"
            label="Nom de la créature"
            value={search}
            onChange={setSearch}
            maxLength={SEARCH_MAX_LENGTH}
            autoComplete="off"
            spellCheck={false}
          />
          <SelectField label="Type" value={type} options={TYPE_OPTIONS} onChange={setType} />
          <SelectField label="Taille" value={size} options={SIZE_OPTIONS} onChange={setSize} />
          <SelectField
            label="Facteur de puissance"
            value={challenge}
            options={CHALLENGE_OPTIONS}
            onChange={setChallenge}
          />
          {hasFilters ? (
            <Button variant="ghost" className={styles.reset} onClick={resetFilters}>
              Effacer la recherche
            </Button>
          ) : null}
        </Form>
      </section>

      <div className={styles.layout}>
        <section className={`card ${styles.browser}`} aria-labelledby={resultsTitleId}>
          <div className={styles.resultsHeader}>
            <h2 id={resultsTitleId} className="section-title">
              Résultats
            </h2>
            {showResults ? (
              <p className="note" aria-hidden="true">
                {results.length}
                {hasMore ? '+' : ''}
              </p>
            ) : null}
          </div>

          {isLoading ? <p className="note">Chargement du bestiaire…</p> : null}

          {error === null ? null : (
            <div className={`error-alert ${styles.alert}`}>
              <p role="alert">{error}</p>
              <Button variant="secondary" onClick={retry}>
                Réessayer
              </Button>
            </div>
          )}

          {showResults && results.length === 0 ? (
            <p className="empty-state">{NO_MONSTER_MESSAGE}</p>
          ) : null}

          {showResults && results.length > 0 ? (
            <ul className={styles.results} aria-labelledby={resultsTitleId} aria-busy={isUpdating}>
              {results.map((result) => (
                <li key={result.id}>
                  <button
                    type="button"
                    className={styles.result}
                    aria-current={result.isSelected ? 'true' : undefined}
                    aria-controls={sheetRegionId}
                    onClick={() => showMonster(result.id)}
                  >
                    <span className={styles.resultName}>{result.name}</span>{' '}
                    <span className={styles.resultKind}>{result.kind}</span>{' '}
                    <span className={styles.resultChallenge}>FP {result.challengeRating}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {showResults && loadMoreError !== null ? (
            <p className="error-alert" role="alert">
              {loadMoreError}
            </p>
          ) : null}

          {showResults && hasMore ? (
            <Button
              variant="secondary"
              className={styles.reset}
              isLoading={isLoadingMore}
              onClick={loadMore}
            >
              Afficher plus de créatures
            </Button>
          ) : null}
        </section>

        <section
          id={sheetRegionId}
          className={`card ${styles.sheet}`}
          aria-label="Fiche de la créature"
          aria-busy={isSheetLoading}
        >
          {sheetError === null ? null : (
            <div className={`error-alert ${styles.alert}`}>
              <p role="alert">{sheetError}</p>
              <Button variant="secondary" onClick={retrySheet}>
                Réessayer
              </Button>
            </div>
          )}
          {isSheetLoading ? <p className="note">Chargement de la fiche…</p> : null}
          {sheet === null ? (
            selectedId === null ? (
              <div className={`empty-state ${styles.sheetEmpty}`}>
                <ScrollText aria-hidden="true" />
                <p>Choisissez une créature pour afficher sa fiche.</p>
              </div>
            ) : null
          ) : (
            <>
              <MonsterSheetContent sheet={sheet} headingRef={sheetHeadingRef} />
              <AddToEncounter monster={{ id: sheet.id, name: sheet.name }} />
            </>
          )}
        </section>
      </div>

      {attribution === null ? null : (
        <footer className={`note ${styles.attribution}`}>
          <p>{attribution.text}</p>
          <p>
            Source :{' '}
            <a href={attribution.sourceUrl} rel="noreferrer">
              {attribution.sourceDocument}
            </a>{' '}
            · Licence :{' '}
            <a href={attribution.licenseUrl} rel="license noreferrer">
              {attribution.license}
            </a>
          </p>
        </footer>
      )}
    </div>
  );
}

function AddToEncounter({ monster }: { monster: { id: string; name: string } }) {
  const state = useAddToEncounter(monster);
  const [isOpen, setIsOpen] = useState(false);

  if (!state.isAvailable) {
    return null;
  }
  return (
    <div className={`stack ${styles.addToEncounter}`}>
      <p>
        <Button
          variant="secondary"
          onClick={() => {
            state.reset();
            setIsOpen(true);
          }}
        >
          Ajouter à une rencontre
        </Button>
      </p>
      {state.lastAdded === null ? null : (
        <p>
          Dernier ajout : <a href={state.lastAdded.path}>{state.lastAdded.name}</a>
        </p>
      )}
      {isOpen ? (
        <AddToEncounterDialog
          monsterName={monster.name}
          state={state}
          onClose={() => setIsOpen(false)}
        />
      ) : null}
    </div>
  );
}

function AddToEncounterDialog({
  monsterName,
  state,
  onClose,
}: {
  monsterName: string;
  state: AddToEncounterState;
  onClose: () => void;
}) {
  const campaignRef = useRef<HTMLSelectElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <FormDialog
      title="Ajouter à une rencontre"
      description={`Un exemplaire de ${monsterName} est ajouté à la rencontre choisie.`}
      onClose={() => {
        if (!state.isPending) {
          onClose();
        }
      }}
      initialFocus={campaignRef}
      formError={error}
      formErrorRef={errorRef}
      submitLabel="Ajouter"
      isPending={state.isPending}
      onSubmit={() => {
        void state.submit().then((message) => {
          if (message === null) {
            onClose();
            return;
          }
          if (
            message === ADD_TO_ENCOUNTER_NAME_REQUIRED ||
            message === ADD_TO_ENCOUNTER_NAME_TOO_LONG
          ) {
            setError(null);
            nameRef.current?.focus();
            return;
          }
          setError(message);
          errorRef.current?.focus();
        });
      }}
    >
      <SelectField
        ref={campaignRef}
        label="Campagne"
        value={state.campaignId}
        options={state.campaignOptions}
        onChange={state.setCampaignId}
      />
      <SelectField
        label="Rencontre"
        value={state.encounterId}
        options={state.encounterOptions}
        onChange={state.setEncounterId}
        help={state.isLoadingEncounters ? 'Chargement des rencontres…' : undefined}
      />
      {state.isNewEncounter ? (
        <TextField
          ref={nameRef}
          label="Nom de la nouvelle rencontre"
          value={state.newName}
          onChange={state.setNewName}
          required
          autoComplete="off"
          help="60 caractères au plus."
          error={state.nameError}
        />
      ) : null}
    </FormDialog>
  );
}
