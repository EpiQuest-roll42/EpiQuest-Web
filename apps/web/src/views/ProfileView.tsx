import { useId, useRef } from 'react';
import { Button } from '../components/Button';
import { DetailList } from '../components/DetailList';
import { Form } from '../components/Form';
import { FormAlert } from '../components/FormAlert';
import { useRequestedFocus } from '../components/useRequestedFocus';
import { useProfile } from '../viewModels/useProfile';
import { UsernameField } from './fields';
import styles from './ProfileView.module.css';

const memberSinceFormat = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

function initialsOf(username: string): string {
  return username.slice(0, 2).toLocaleUpperCase('fr');
}

export function ProfileView() {
  const {
    user,
    username,
    setUsername,
    usernameError,
    formError,
    isSaving,
    focusRequest,
    saveUsername,
  } = useProfile();
  const usernameRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);
  const accountTitleId = useId();
  const usernameTitleId = useId();

  useRequestedFocus(focusRequest, { username: usernameRef, form: formErrorRef });

  return (
    <div className={`page ${styles.page}`}>
      <h1 className={styles.title} tabIndex={-1}>
        Profil
      </h1>

      {user !== null && (
        <section className="card stack" aria-labelledby={accountTitleId}>
          <div className={styles.cardHeader}>
            <span className={styles.avatar} aria-hidden="true">
              {initialsOf(user.username)}
            </span>
            <h2 id={accountTitleId} className={styles.cardTitle}>
              Mon compte
            </h2>
          </div>
          <DetailList
            details={[
              { term: 'Pseudo', value: user.username },
              { term: 'Adresse e-mail', value: user.email },
              {
                term: 'Membre depuis',
                value: (
                  <time dateTime={user.createdAt}>
                    {memberSinceFormat.format(new Date(user.createdAt))}
                  </time>
                ),
              },
            ]}
          />
        </section>
      )}

      <section className="card stack" aria-labelledby={usernameTitleId}>
        <h2 id={usernameTitleId} className={styles.cardTitle}>
          Modifier le pseudo
        </h2>
        <p className="note">Le pseudo est visible par les autres joueurs.</p>

        <FormAlert ref={formErrorRef} message={formError} />

        <Form className="stack" onSubmit={saveUsername}>
          <UsernameField
            ref={usernameRef}
            value={username}
            onChange={setUsername}
            error={usernameError}
          />
          <Button type="submit" className={styles.action} isLoading={isSaving}>
            Enregistrer
          </Button>
        </Form>
      </section>
    </div>
  );
}
