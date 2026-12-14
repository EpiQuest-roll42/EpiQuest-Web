import { useId } from 'react';
import { Button } from '../../components/Button';
import { FormAlert } from '../../components/FormAlert';
import { useLogout } from '../../viewModels/useLogout';
import styles from '../SettingsView.module.css';

export function SessionSetting() {
  const { logout, isLoggingOut, error } = useLogout();
  const titleId = useId();

  return (
    <section className="stack" aria-labelledby={titleId}>
      <h3 id={titleId} className={styles.subtitle}>
        Session
      </h3>
      <FormAlert message={error} />
      <div className={`${styles.row} ${styles.session}`}>
        <p>Cet appareil est connecté à votre compte.</p>
        <Button variant="secondary" onClick={logout} isLoading={isLoggingOut}>
          Se déconnecter
        </Button>
      </div>
    </section>
  );
}
