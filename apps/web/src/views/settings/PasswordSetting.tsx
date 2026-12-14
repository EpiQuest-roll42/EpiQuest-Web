import { useRef } from 'react';
import { Button } from '../../components/Button';
import { Form } from '../../components/Form';
import { FormAlert } from '../../components/FormAlert';
import { useRequestedFocus } from '../../components/useRequestedFocus';
import { useChangePassword } from '../../viewModels/useChangePassword';
import { CurrentPasswordField, NewPasswordField } from '../fields';
import styles from '../SettingsView.module.css';

export function PasswordSetting() {
  const {
    currentPassword,
    setCurrentPassword,
    newPassword,
    setNewPassword,
    currentPasswordError,
    newPasswordError,
    formError,
    isSaving,
    focusRequest,
    save,
  } = useChangePassword();
  const currentPasswordRef = useRef<HTMLInputElement>(null);
  const newPasswordRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);

  useRequestedFocus(focusRequest, {
    currentPassword: currentPasswordRef,
    newPassword: newPasswordRef,
    form: formErrorRef,
  });

  return (
    <Form className="stack" onSubmit={save}>
      <FormAlert ref={formErrorRef} message={formError} />
      <div className={styles.passwordFields}>
        <CurrentPasswordField
          ref={currentPasswordRef}
          value={currentPassword}
          onChange={setCurrentPassword}
          error={currentPasswordError}
        />
        <NewPasswordField
          ref={newPasswordRef}
          value={newPassword}
          onChange={setNewPassword}
          error={newPasswordError}
        />
      </div>
      <p className="note">Vos autres sessions seront fermées.</p>
      <Button type="submit" variant="secondary" className={styles.action} isLoading={isSaving}>
        Mettre à jour le mot de passe
      </Button>
    </Form>
  );
}
