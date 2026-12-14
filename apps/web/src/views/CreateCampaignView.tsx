import { useRef } from 'react';
import { Info, Plus } from 'lucide-react';
import { Button } from '../components/Button';
import { Form } from '../components/Form';
import { FormAlert } from '../components/FormAlert';
import { TextAreaField } from '../components/TextAreaField';
import { TextField } from '../components/TextField';
import { useRequestedFocus } from '../components/useRequestedFocus';
import { CAMPAIGN_NAME_HELP, useCreateCampaign } from '../viewModels/useCreateCampaign';
import styles from './CampaignPages.module.css';
import { PageHeader } from './PageHeader';

export function CreateCampaignView() {
  const state = useCreateCampaign();
  const nameRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);

  useRequestedFocus(state.focusRequest, {
    name: nameRef,
    description: descriptionRef,
    form: formErrorRef,
  });

  return (
    <div className={`page page--narrow ${styles.page}`}>
      <PageHeader
        icon={Plus}
        title="Créer une campagne"
        description="Donnez-lui un nom : vous en serez le MJ, et vous pourrez inviter vos joueurs juste après."
      />
      <Form className={`card ${styles.card}`} onSubmit={state.create}>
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
        <section className="callout" aria-labelledby="campagne-ensuite">
          <Info aria-hidden="true" />
          <div>
            <h2 id="campagne-ensuite" className="section-title">
              Et ensuite ?
            </h2>
            <p>
              Le code d’invitation est créé avec la campagne. L’étape suivante est la préparation :
              la carte, les PNJ, les lieux et les documents.
            </p>
          </div>
        </section>
        <div className="form-actions">
          <Button type="submit" isLoading={state.isCreating}>
            Créer la campagne
          </Button>
          <a className="button button--ghost" href="/campagnes">
            Annuler
          </a>
        </div>
      </Form>
    </div>
  );
}
