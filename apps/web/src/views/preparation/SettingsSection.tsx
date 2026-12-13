import { Save, Trash2, TriangleAlert } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { Form } from '../../components/Form';
import { FormAlert } from '../../components/FormAlert';
import { TextAreaField } from '../../components/TextAreaField';
import { TextField } from '../../components/TextField';
import { useRequestedFocus } from '../../components/useRequestedFocus';
import { useCampaignSettings } from '../../viewModels/useCampaignSettings';
import { CAMPAIGN_NAME_HELP } from '../../viewModels/useCreateCampaign';
import styles from '../CampaignPages.module.css';
import { ConfirmDialog } from './PlayersSection';

export function SettingsSection() {
  const state = useCampaignSettings();
  const titleId = useId();
  const dangerTitleId = useId();
  const [isDeleting, setIsDeleting] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);

  useRequestedFocus(state.focusRequest, {
    name: nameRef,
    description: descriptionRef,
    form: formErrorRef,
  });

  if (!state.isReady) {
    return (
      <section className="card">
        <p className="note">Chargement des réglages…</p>
      </section>
    );
  }

  return (
    <>
      <section className="card stack" aria-labelledby={titleId}>
        <h2 id={titleId} className="card__title">
          Nom et description
        </h2>
        <Form className="stack" onSubmit={state.save}>
          <FormAlert ref={formErrorRef} message={state.formError} />
          <TextField
            ref={nameRef}
            label="Nom de la campagne"
            value={state.name}
            onChange={state.setName}
            required
            help={CAMPAIGN_NAME_HELP}
            error={state.fieldErrors.name}
            autoComplete="off"
          />
          <TextAreaField
            ref={descriptionRef}
            label="Description"
            value={state.description}
            onChange={state.setDescription}
            help={`Facultative. ${state.descriptionCounter}`}
            error={state.fieldErrors.description}
          />
          <div className="form-actions">
            <Button type="submit" icon={Save} isLoading={state.isSaving}>
              Enregistrer
            </Button>
          </div>
        </Form>
      </section>
      <section className={`card stack ${styles.danger}`} aria-labelledby={dangerTitleId}>
        <h2 id={dangerTitleId} className="card__title">
          Supprimer la campagne
        </h2>
        <div className="callout callout--danger">
          <TriangleAlert aria-hidden="true" />
          <div>
            <p>
              La campagne, ses cartes, ses notes et son journal sont supprimés pour tous les
              membres, et son code d’invitation cesse de fonctionner.
            </p>
          </div>
        </div>
        <div className={styles.actions}>
          <Button variant="danger" icon={Trash2} onClick={() => setIsDeleting(true)}>
            Supprimer la campagne
          </Button>
        </div>
      </section>
      {isDeleting ? (
        <ConfirmDialog
          title={`Supprimer « ${state.campaignName} » ?`}
          text="Cette suppression est définitive, pour vous et pour les joueurs."
          submitLabel="Supprimer définitivement"
          onClose={() => setIsDeleting(false)}
          onConfirm={state.remove}
        />
      ) : null}
    </>
  );
}
