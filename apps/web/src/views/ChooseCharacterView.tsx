import { useId, useRef } from 'react';
import { Plus, UserRoundCheck } from 'lucide-react';
import { Button } from '../components/Button';
import { Form } from '../components/Form';
import { FormAlert } from '../components/FormAlert';
import { useRequestedFocus } from '../components/useRequestedFocus';
import { useChooseCharacter } from '../viewModels/useChooseCharacter';
import { Avatar } from '../components/Avatar';
import styles from './CampaignPages.module.css';
import { PageHeader } from './PageHeader';

export function ChooseCharacterView() {
  const state = useChooseCharacter();
  const radioName = useId();
  const choiceErrorId = useId();
  const firstOptionRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);

  useRequestedFocus(state.focusRequest, { choice: firstOptionRef, form: formErrorRef });

  if (state.isLoading || state.loadError !== null) {
    return (
      <div className={`page page--narrow ${styles.page}`}>
        <PageHeader icon={UserRoundCheck} title="Choisir mon personnage" />
        <div className={`card ${styles.card}`}>
          {state.loadError === null ? (
            <p className="note">Chargement…</p>
          ) : (
            <p role="alert">{state.loadError}</p>
          )}
          <a className="link-quiet" href={state.cancelPath}>
            Retour à mes campagnes
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className={`page page--narrow ${styles.page}`}>
      <PageHeader
        icon={UserRoundCheck}
        eyebrow={state.campaignName}
        title="Choisir mon personnage"
        description="Le personnage choisi rejoint la table : le MJ et les autres joueurs le verront."
      />
      {state.isGameMaster ? (
        <div className={`card ${styles.card}`}>
          <p>Le MJ n’a pas de personnage dans sa campagne : cet écran est réservé aux joueurs.</p>
          <a className="link-quiet" href={state.cancelPath}>
            Retour à mes campagnes
          </a>
        </div>
      ) : state.options.length === 0 ? (
        <div className={`card ${styles.card}`}>
          <p className="empty-state">
            Aucun personnage disponible : seuls les personnages terminés et qui ne jouent pas déjà
            dans une autre campagne peuvent être choisis.
          </p>
          <div className="form-actions">
            <a className="button button--primary" href={state.newCharacterPath}>
              <Plus className="button__icon" aria-hidden="true" />
              Créer un personnage
            </a>
            <a className="button button--ghost" href={state.cancelPath}>
              Annuler
            </a>
          </div>
        </div>
      ) : (
        <Form className={`card ${styles.card}`} onSubmit={state.confirm}>
          <FormAlert ref={formErrorRef} message={state.error} />
          <fieldset
            className={styles.options}
            aria-describedby={state.choiceError === null ? undefined : choiceErrorId}
          >
            <legend className="choice-group__legend">Personnages disponibles</legend>
            {state.options.map((option, index) => (
              <label key={option.id} className={styles.option}>
                <input
                  ref={index === 0 ? firstOptionRef : undefined}
                  type="radio"
                  name={radioName}
                  value={option.id}
                  checked={state.selectedId === option.id}
                  onChange={() => state.select(option.id)}
                  aria-invalid={state.choiceError === null ? undefined : true}
                />
                <Avatar name={option.name} tone="ally" />
                <span className={styles.optionText}>
                  <span className={styles.optionName}>
                    {option.name}
                    {option.isCurrent ? ' (personnage actuel)' : ''}
                  </span>
                  <span className={styles.optionDetails}>{option.details}</span>
                </span>
              </label>
            ))}
            {state.choiceError === null ? null : (
              <p id={choiceErrorId} className="field__error">
                {state.choiceError}
              </p>
            )}
          </fieldset>
          <div className="form-actions">
            <Button type="submit" isLoading={state.isSaving}>
              Confirmer
            </Button>
            <a className="button button--ghost" href={state.cancelPath}>
              Annuler
            </a>
            <a className={`button button--secondary ${styles.push}`} href={state.newCharacterPath}>
              <Plus className="button__icon" aria-hidden="true" />
              Créer un personnage
            </a>
          </div>
        </Form>
      )}
    </div>
  );
}
