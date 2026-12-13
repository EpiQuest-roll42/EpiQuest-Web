import { UserPlus, WandSparkles } from 'lucide-react';
import { useRef } from 'react';
import { Button } from '../components/Button';
import { Form } from '../components/Form';
import { FormAlert } from '../components/FormAlert';
import { TextField } from '../components/TextField';
import { useRequestedFocus } from '../components/useRequestedFocus';
import { CHARACTER_NAME_HELP, useNewCharacter } from '../viewModels/useNewCharacter';
import { PageHeader } from './PageHeader';

export function NewCharacterView() {
  const { name, setName, nameError, formError, isCreating, focusRequest, create } =
    useNewCharacter();
  const nameRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);

  useRequestedFocus(focusRequest, { name: nameRef, form: formErrorRef });

  return (
    <div className="page page--narrow">
      <PageHeader
        icon={UserPlus}
        eyebrow="Personnages"
        title="Nouveau personnage"
        description="Donnez-lui un nom : l'assistant vous guide ensuite en 8 étapes, selon les règles de la 5e édition (SRD 5.1). Le brouillon est enregistré à chaque choix."
      />
      <Form className="card stack" onSubmit={create}>
        <FormAlert ref={formErrorRef} message={formError} />
        <TextField
          ref={nameRef}
          label="Nom du personnage"
          value={name}
          onChange={setName}
          required
          help={CHARACTER_NAME_HELP}
          error={nameError}
          autoComplete="off"
        />
        <div className="form-actions">
          <Button type="submit" icon={WandSparkles} isLoading={isCreating}>
            Commencer la création
          </Button>
        </div>
      </Form>
    </div>
  );
}
