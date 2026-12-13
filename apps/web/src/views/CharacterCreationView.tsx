import { Check, ChevronLeft, ChevronRight, Minus, Plus, Save, ScrollText } from 'lucide-react';
import { useId } from 'react';
import { Button } from '../components/Button';
import type { StepSlug } from '../viewModels/characterCreation';
import {
  useCharacterCreation,
  type AbilityStepState,
  type CharacterCreationScreenState,
  type CreationDetail,
  type CreationPreview,
  type CreationStepContent,
} from '../viewModels/useCharacterCreation';
import { ChoiceFieldset } from './character/ChoiceFieldset';
import styles from './CharacterCreationView.module.css';
import { stayInApp } from './stayInApp';

export function CharacterCreationView() {
  const state = useCharacterCreation();
  const { isLoading, error, retry, current, sheetPath } = state;

  if (isLoading || error !== null || current === null) {
    return (
      <div className={`page ${styles.page}`}>
        <h1 tabIndex={-1}>Création de personnage</h1>
        {isLoading || (error === null && current === null) ? (
          <p className="note">Chargement de la création…</p>
        ) : (
          <div className={`error-alert ${styles.alert}`}>
            <p role="alert">{error}</p>
            <Button variant="secondary" onClick={retry}>
              Réessayer
            </Button>
            {sheetPath === null ? null : (
              <a className="button button--secondary" href={sheetPath}>
                Voir la fiche
              </a>
            )}
          </div>
        )}
      </div>
    );
  }

  return <CreationScreen state={state} current={current} />;
}

function CreationScreen({
  state,
  current,
}: {
  state: CharacterCreationScreenState;
  current: NonNullable<CharacterCreationScreenState['current']>;
}) {
  const { steps, preview, previous, next, goToStep, saveError, sheetPath } = state;
  const doneCount = steps.filter((step) => step.status === 'done').length;

  return (
    <div className={`page ${styles.page}`}>
      <div className={styles.header}>
        <div className={styles.headerText}>
          <p className={styles.eyebrow}>
            Création de <span className={styles.characterName}>{preview?.name}</span>
          </p>
          <h1 className={styles.title} tabIndex={-1}>
            Étape {current.number} sur {steps.length} : {current.title}
          </h1>
        </div>
        {sheetPath === null ? null : (
          <a className={`button button--ghost ${styles.sheetLink}`} href={sheetPath}>
            <ScrollText className="button__icon" aria-hidden="true" />
            Voir la fiche en brouillon
          </a>
        )}
        <span className={styles.progress} aria-hidden="true">
          <span
            className={styles.progressFill}
            style={{ width: `${Math.round((doneCount / steps.length) * 100)}%` }}
          />
        </span>
      </div>

      <div className={styles.workspace}>
        <nav aria-label="Étapes de la création" className={styles.stepperNav}>
          <ol className={styles.stepper}>
            {steps.map((step) => (
              <li key={step.slug} className={styles.step} data-status={step.status}>
                <a
                  href={step.path}
                  className={styles.stepLink}
                  aria-current={step.isCurrent ? 'step' : undefined}
                  data-status={step.status}
                  onClick={(event) => stayInApp(event, () => goToStep(step.slug))}
                >
                  <span className={styles.stepNumber}>
                    {step.status === 'done' && !step.isCurrent ? (
                      <Check aria-hidden="true" size="1em" className={styles.stepIcon} />
                    ) : (
                      step.number
                    )}
                    {step.status === 'done' && !step.isCurrent ? (
                      <span className="visually-hidden">{step.number}</span>
                    ) : null}
                  </span>{' '}
                  <span className={styles.stepTitle}>{step.title}</span>
                  <span className="visually-hidden">,</span>{' '}
                  <span className="visually-hidden">{step.statusLabel}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className={styles.layout}>
          <section className={`card stack ${styles.content}`} aria-label={current.title}>
            {saveError === null ? null : (
              <p className="error-alert" role="alert">
                {saveError}
              </p>
            )}
            <StepContent state={state} content={state.content} />
            <div className={styles.navigation}>
              <Button variant="ghost" icon={Save} onClick={state.saveDraft}>
                Enregistrer le brouillon
              </Button>
              <div className={styles.navigationSteps}>
                {previous === null ? null : (
                  <a
                    className="button button--secondary"
                    href={previous.path}
                    onClick={(event) => stayInApp(event, () => goToStep(previous.slug))}
                  >
                    <ChevronLeft className="button__icon" aria-hidden="true" />
                    Précédent <span className="visually-hidden">: {previous.title}</span>
                  </a>
                )}
                {next === null ? null : (
                  <a
                    className="button button--primary"
                    href={next.path}
                    onClick={(event) => stayInApp(event, () => goToStep(next.slug))}
                  >
                    Suivant : {next.title.toLowerCase()}
                    <ChevronRight className="button__icon" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </section>

          {preview === null ? null : <PreviewPanel preview={preview} />}
        </div>
      </div>
    </div>
  );
}

function StepContent({
  state,
  content,
}: {
  state: CharacterCreationScreenState;
  content: CreationStepContent | null;
}) {
  if (content === null) {
    return <p className="note">Chargement de l'étape…</p>;
  }
  switch (content.kind) {
    case 'choices':
      return (
        <>
          {content.groups.map((group) => (
            <ChoiceFieldset key={group.id} group={group} onChoose={state.choose} />
          ))}
          {content.detail === null ? null : <DetailCard detail={content.detail} />}
        </>
      );
    case 'abilities':
      return content.abilities === null ? (
        <p className="note">Chargement des caractéristiques…</p>
      ) : (
        <AbilitiesStep abilities={content.abilities} state={state} />
      );
    case 'prerequisite':
      return (
        <div className="stack">
          <p>{content.message}</p>
          <StepLink slug={content.slug} label={content.linkLabel} state={state} />
        </div>
      );
    case 'not-applicable':
      return <p className="note">{content.message}</p>;
    case 'summary':
      return <SummaryStep warnings={content.warnings} state={state} />;
  }
}

function StepLink({
  slug,
  label,
  state,
}: {
  slug: StepSlug;
  label: string;
  state: CharacterCreationScreenState;
}) {
  const step = state.steps.find((item) => item.slug === slug);
  if (step === undefined) {
    return null;
  }
  return (
    <a href={step.path} onClick={(event) => stayInApp(event, () => state.goToStep(slug))}>
      {label}
    </a>
  );
}

function DetailCard({ detail }: { detail: CreationDetail }) {
  const titleId = useId();
  return (
    <section className={`stack ${styles.detail}`} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.subTitle}>
        {detail.title}
      </h2>
      <dl className={styles.detailList}>
        {detail.items.map((item) => (
          <div key={item.term} className={styles.detailItem}>
            <dt>{item.term}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
      {detail.description.map((paragraph) => (
        <p key={paragraph} className={styles.description}>
          {paragraph}
        </p>
      ))}
    </section>
  );
}

function AbilitiesStep({
  abilities,
  state,
}: {
  abilities: AbilityStepState;
  state: CharacterCreationScreenState;
}) {
  const methodName = useId();
  const tableCaptionId = useId();
  const { method, rows, pointsRemaining } = abilities;

  return (
    <div className="stack">
      <fieldset className="choice-group">
        <legend className="choice-group__legend">Méthode de répartition</legend>
        <div className="choice-group__options">
          {abilities.methods.map((option) => (
            <label key={option.value} className="choice-group__option">
              <input
                type="radio"
                name={methodName}
                value={option.value}
                checked={method === option.value}
                onChange={() => state.setMethod(option.value)}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      {method === null ? (
        <p className="note">Choisissez une méthode pour répartir les six caractéristiques.</p>
      ) : null}

      {method === 'pointBuy' && pointsRemaining !== null ? (
        <p className={styles.points}>
          <span className={styles.pointsLabel}>Points restants</span>{' '}
          <span className={styles.pointsValue}>
            {pointsRemaining.remaining} / {pointsRemaining.budget}
          </span>
        </p>
      ) : null}

      {method === 'roll' && abilities.canRoll ? (
        <div className="stack">
          <p className="note">
            Le serveur lance 4d6 six fois et garde les trois meilleurs dés de chaque jet. Un seul
            tirage par personnage.
          </p>
          <Button onClick={state.rollAbilities} isLoading={abilities.isRolling}>
            Tirer les caractéristiques
          </Button>
        </div>
      ) : null}

      {abilities.rolledDetails === null ? null : (
        <ul className={styles.rolls} aria-label="Détail du tirage">
          {abilities.rolledDetails.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}

      {rows.length === 0 ? null : (
        <div className="table-scroll">
          <table className="data-table" aria-describedby={tableCaptionId}>
            <caption>Répartition des caractéristiques</caption>
            <thead>
              <tr>
                <th scope="col">Caractéristique</th>
                <th scope="col">Base</th>
                <th scope="col">Bonus d'espèce</th>
                <th scope="col">Total</th>
                <th scope="col">Modificateur</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.code}>
                  <th scope="row">
                    {row.label} <span className={styles.abbreviation}>{row.abbreviation}</span>
                  </th>
                  <td>
                    {method === 'pointBuy' ? (
                      <span className={styles.counter}>
                        <Button
                          variant="secondary"
                          icon={Minus}
                          label={`Diminuer ${row.label}`}
                          className={styles.counterButton}
                          onClick={() => state.changeBase(row.code, -1)}
                        />
                        <span className={styles.baseValue}>{row.base}</span>
                        <Button
                          variant="secondary"
                          icon={Plus}
                          label={`Augmenter ${row.label}`}
                          className={styles.counterButton}
                          onClick={() => state.changeBase(row.code, 1)}
                        />
                      </span>
                    ) : (
                      <select
                        className={`field__input ${styles.baseSelect}`}
                        aria-label={`Base de ${row.label}`}
                        value={row.base}
                        onChange={(event) => state.setBase(row.code, Number(event.target.value))}
                      >
                        {abilities.valueOptions.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td>{row.bonus}</td>
                  <td className={styles.total}>{row.total}</td>
                  <td>{row.modifier}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p id={tableCaptionId} className="note">
            {method === 'pointBuy'
              ? 'Chaque valeur va de 8 à 15 ; les valeurs hautes coûtent plus cher.'
              : 'Choisir une valeur déjà prise l’échange avec la caractéristique qui la portait.'}{' '}
            Les bonus d'espèce viennent de l'étape Espèce.
          </p>
        </div>
      )}

      {abilities.isDirty ? (
        <p className="note">
          Modifications non enregistrées : elles le seront au changement d'étape ou avec «
          Enregistrer le brouillon ».
        </p>
      ) : null}
    </div>
  );
}

function SummaryStep({
  warnings,
  state,
}: {
  warnings: readonly { key: string; text: string; slug: StepSlug; stepTitle: string }[];
  state: CharacterCreationScreenState;
}) {
  const titleId = useId();
  if (warnings.length === 0) {
    return (
      <div className="stack">
        <p>Toutes les étapes sont complètes. Vérifiez l'aperçu puis terminez la création.</p>
        <Button onClick={state.finalize} isLoading={state.isFinalizing}>
          Terminer la création
        </Button>
      </div>
    );
  }
  return (
    <section className="stack" aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.subTitle}>
        Points à compléter
      </h2>
      <ul className={styles.warnings}>
        {warnings.map((warning) => (
          <li key={warning.key}>
            {warning.text}{' '}
            <StepLink
              slug={warning.slug}
              label={`Aller à l’étape ${warning.stepTitle}`}
              state={state}
            />
          </li>
        ))}
      </ul>
      <p className="note">La création pourra être terminée une fois ces points complétés.</p>
    </section>
  );
}

function PreviewPanel({ preview }: { preview: CreationPreview }) {
  const titleId = useId();
  return (
    <section className={`card stack ${styles.preview}`} aria-labelledby={titleId}>
      <h2 id={titleId} className="section-title">
        Aperçu
      </h2>
      <p className={styles.previewName}>{preview.name}</p>
      <p className={styles.previewSummary}>{preview.summary}</p>
      <dl className={styles.previewStats}>
        {preview.stats.map((stat) => (
          <div key={stat.label} className={styles.previewStat}>
            <dt className={styles.previewLabel}>{stat.label}</dt>
            <dd className={styles.previewValue}>{stat.value}</dd>
          </div>
        ))}
      </dl>
      <p>
        <span className={styles.previewLabel}>Sauvegardes maîtrisées :</span> {preview.savingThrows}
      </p>
      {preview.notes.map((note) => (
        <p key={note} className={`note ${styles.previewNote}`}>
          {note}
        </p>
      ))}
      <p className="note">Valeurs calculées par le serveur à partir des choix enregistrés.</p>
    </section>
  );
}
