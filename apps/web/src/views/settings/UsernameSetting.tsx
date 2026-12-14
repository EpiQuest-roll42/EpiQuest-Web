import { useRef } from 'react';
import { Button } from '../../components/Button';
import { Form } from '../../components/Form';
import { FormAlert } from '../../components/FormAlert';
import { useRequestedFocus } from '../../components/useRequestedFocus';
import { useChangeUsername } from '../../viewModels/useChangeUsername';
import { UsernameField } from '../fields';
import styles from '../SettingsView.module.css';

export function UsernameSetting() {
  const { username, setUsername, usernameError, formError, isSaving, focusRequest, saveUsername } =
    useChangeUsername();
  const usernameRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);

  useRequestedFocus(focusRequest, { username: usernameRef, form: formErrorRef });

  return (
    <Form className="stack" onSubmit={saveUsername}>
      <FormAlert ref={formErrorRef} message={formError} />
      <UsernameField
        ref={usernameRef}
        value={username}
        onChange={setUsername}
        error={usernameError}
      />
      <p className="note">Le pseudo est visible par les autres joueurs.</p>
      <Button type="submit" className={styles.action} isLoading={isSaving}>
        Enregistrer <span className="visually-hidden">le pseudo</span>
      </Button>
    </Form>
  );
}
