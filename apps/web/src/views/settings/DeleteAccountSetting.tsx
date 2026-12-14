import { useId, useRef } from 'react';
import { Button } from '../../components/Button';
import { FormDialog } from '../../components/FormDialog';
import { useRequestedFocus } from '../../components/useRequestedFocus';
import { useDeleteAccount } from '../../viewModels/useDeleteAccount';
import { CurrentPasswordField } from '../fields';
import styles from '../SettingsView.module.css';

export function DeleteAccountSetting() {
  const {
    isOpen,
    open,
    close,
    currentPassword,
    setCurrentPassword,
    currentPasswordError,
    formError,
    isDeleting,
    focusRequest,
    deleteAccount,
  } = useDeleteAccount();
  const currentPasswordRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);
  const titleId = useId();

  useRequestedFocus(focusRequest, { currentPassword: currentPasswordRef, form: formErrorRef });

  return (
    <section className={`${styles.row} ${styles.danger}`} aria-labelledby={titleId}>
      <div>
        <h3 id={titleId} className={`${styles.subtitle} ${styles.dangerTitle}`}>
          Supprimer mon compte
        </h3>
        <p className="note">Action définitive, confirmée par mot de passe.</p>
      </div>
      <Button variant="danger" onClick={open}>
        Supprimer <span className="visually-hidden">mon compte</span>
      </Button>

      {isOpen && (
        <FormDialog
          title="Supprimer mon compte ?"
          description="Votre compte et vos données seront supprimés définitivement. Saisissez votre mot de passe actuel pour confirmer."
          onClose={close}
          initialFocus={currentPasswordRef}
          formError={formError}
          formErrorRef={formErrorRef}
          onSubmit={deleteAccount}
          submitLabel="Supprimer définitivement"
          submitVariant="danger"
          isPending={isDeleting}
        >
          <CurrentPasswordField
            ref={currentPasswordRef}
            value={currentPassword}
            onChange={setCurrentPassword}
            error={currentPasswordError}
          />
        </FormDialog>
      )}
    </section>
  );
}
