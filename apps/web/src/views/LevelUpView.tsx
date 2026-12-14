import { ArrowUpCircle, Minus, Plus } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { Button } from '../components/Button';
import { Form } from '../components/Form';
import { FormAlert } from '../components/FormAlert';
import { useLevelUp, type HitPointMethod, type LevelUpState } from '../viewModels/useLevelUp';
import creation from './CharacterCreationView.module.css';
import { ChoiceFieldset } from './character/ChoiceFieldset';
import styles from './LevelUpView.module.css';
import { PageHeader } from './PageHeader';

const HIT_POINT_METHODS: { value: HitPointMethod; label: string }[] = [
  { value: 'average', label: 'Prendre la moyenne' },
  { value: 'roll', label: 'Lancer le dé de vie (le serveur lance)' },
];

export function LevelUpView() {
  const state = useLevelUp();

  if (state.isLoading || state.error !== null) {
    return (
      <div className={'page page--narrow'}>
        <PageHeader icon={ArrowUpCircle} eyebrow="Fiche de personnage" title="Montée de niveau" />
        {state.error === null ? (
          <p className="note">Chargement des choix du niveau suivant…</p>
        ) : (
          <div className="stack">
            <p role="alert">{state.error}</p>
            <p>
              <a className="button button--secondary" href={state.sheetPath}>
                Retour à la fiche
              </a>
            </p>
          </div>
        )}
      </div>
    );
  }

  return <LevelUpForm state={state} />;
}

function LevelUpForm({ state }: { state: LevelUpState }) {
  const formErrorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.formError !== null) {
      formErrorRef.current?.focus();
    }
  }, [state.formError]);
  const ids = {
    hitPoints: useId(),
    features: useId(),
    choices: useId(),
    abilities: useId(),
    summary: useId(),
    remaining: useId(),
  };

  return (
    <div className={'page page--narrow'}>
      <PageHeader
        icon={ArrowUpCircle}
        eyebrow="Fiche de personnage"
        title={`Montée de niveau : ${state.characterName}`}
        description={
          <>
            <span className={styles.levels}>
              Niveau {state.fromLevel} → niveau {state.toLevel}
            </span>
            <span className="visually-hidden">.</span> Le niveau 5 est le maximum de Lanterne.
          </>
        }
      />
      <FormAlert ref={formErrorRef} message={state.formError} />
      <Form className="stack" onSubmit={state.submit}>
        <section className="card stack" aria-labelledby={ids.hitPoints}>
          <h2 id={ids.hitPoints} className={`card__title ${styles.stepTitle}`}>
            <span className={styles.stepNumber}>1</span>
            <span className="visually-hidden">.</span> Points de vie
          </h2>
          <fieldset className="choice-group">
            <legend className="choice-group__legend">Méthode</legend>
            <div className="choice-group__options">
              {HIT_POINT_METHODS.map((method) => (
                <label key={method.value} className="choice-group__option">
                  <input
                    type="radio"
                    name="hitPointMethod"
                    value={method.value}
                    checked={state.hitPointMethod === method.value}
                    onChange={() => state.setHitPointMethod(method.value)}
                  />
                  {method.label}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="callout">{state.hitPointsCalculation}</p>
        </section>

        <section className="card stack" aria-labelledby={ids.features}>
          <h2 id={ids.features} className={`card__title ${styles.stepTitle}`}>
            <span className={styles.stepNumber}>2</span>
            <span className="visually-hidden">.</span> Capacités obtenues
          </h2>
          {state.features.length === 0 ? (
            <p className="note">Aucune nouvelle capacité à ce niveau.</p>
          ) : (
            <ul className="row-list">
              {state.features.map((feature) => (
                <li key={feature.id} className="row">
                  <span className="row__main">
                    <strong className="row__title">{feature.name}</strong>
                    <span className="row__meta">{feature.source}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card stack" aria-labelledby={ids.choices}>
          <h2 id={ids.choices} className={`card__title ${styles.stepTitle}`}>
            <span className={styles.stepNumber}>3</span>
            <span className="visually-hidden">.</span> Choix
          </h2>
          {state.groups.length === 0 ? (
            <p className="note">Aucun choix à faire à ce niveau.</p>
          ) : (
            state.groups.map((group) => (
              <ChoiceFieldset key={group.id} group={group} onChoose={state.choose} />
            ))
          )}
        </section>

        {state.abilityIncrease === null ? null : (
          <section className="card stack" aria-labelledby={ids.abilities}>
            <h2 id={ids.abilities} className={`card__title ${styles.stepTitle}`}>
              <span className={styles.stepNumber}>4</span>
              <span className="visually-hidden">.</span> Augmentation de caractéristiques
            </h2>
            <p id={ids.remaining} className="note">
              {state.abilityIncrease.remaining}
            </p>
            <div className="table-scroll">
              <table className="data-table" aria-describedby={ids.remaining}>
                <caption>Valeurs avant et après la montée de niveau</caption>
                <thead>
                  <tr>
                    <th scope="col">Caractéristique</th>
                    <th scope="col">Avant</th>
                    <th scope="col">Points ajoutés</th>
                    <th scope="col">Après</th>
                  </tr>
                </thead>
                <tbody>
                  {state.abilityIncrease.rows.map((row) => (
                    <tr key={row.code}>
                      <th scope="row">{row.label}</th>
                      <td>{row.before}</td>
                      <td>
                        <span className={creation.counter}>
                          <Button
                            variant="secondary"
                            icon={Minus}
                            label={`Retirer un point de ${row.label}`}
                            className={creation.counterButton}
                            onClick={() => state.decrease(row.code)}
                          />
                          <span className={creation.baseValue}>{row.added}</span>
                          <Button
                            variant="secondary"
                            icon={Plus}
                            label={`Ajouter un point à ${row.label}`}
                            className={creation.counterButton}
                            onClick={() => state.increase(row.code)}
                          />
                        </span>
                      </td>
                      <td className={creation.total}>{row.after}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="card stack" aria-labelledby={ids.summary}>
          <h2 id={ids.summary} className={`card__title ${styles.stepTitle}`}>
            <span className={styles.stepNumber}>{state.abilityIncrease === null ? '4' : '5'}</span>
            <span className="visually-hidden">.</span> Récapitulatif
          </h2>
          <ul className={styles.summary}>
            {state.summary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>

        <div className="form-actions">
          <Button type="submit" icon={ArrowUpCircle} isLoading={state.isSubmitting}>
            {state.submitLabel}
          </Button>
          <a className="button button--secondary" href={state.sheetPath}>
            Annuler
          </a>
        </div>
      </Form>
    </div>
  );
}
