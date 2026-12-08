import { useEffect, useId, useRef } from 'react';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { useProfile } from '../viewModels/useProfile';
import { USERNAME_HELP } from '../viewModels/usernameRules';
import styles from './ProfileView.module.css';

const memberSinceFormat = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

function initialsOf(username: string): string {
  return username.slice(0, 2).toLocaleUpperCase('fr');
}

export function ProfileView() {
  const { user, username, setUsername, usernameError, formError, isSaving, focusRequest, save } =
    useProfile();
  const usernameRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);
  const accountTitleId = useId();
  const usernameTitleId = useId();

  useEffect(() => {
    if (focusRequest === null) {
      return;
    }
    const targets = { username: usernameRef, form: formErrorRef };
    targets[focusRequest.target].current?.focus();
  }, [focusRequest]);

  return (
    <div className={styles.page}>
      <h1 className={styles.title} tabIndex={-1}>
        Profil
      </h1>

      {user !== null && (
        <section className={styles.card} aria-labelledby={accountTitleId}>
          <div className={styles.cardHeader}>
            <span className={styles.avatar} aria-hidden="true">
              {initialsOf(user.username)}
            </span>
            <h2 id={accountTitleId} className={styles.cardTitle}>
              Mon compte
            </h2>
          </div>
          <dl className={styles.details}>
            <div className={styles.detail}>
              <dt className={styles.term}>Pseudo</dt>
              <dd className={styles.value}>{user.username}</dd>
            </div>
            <div className={styles.detail}>
              <dt className={styles.term}>Adresse e-mail</dt>
              <dd className={styles.value}>{user.email}</dd>
            </div>
            <div className={styles.detail}>
              <dt className={styles.term}>Membre depuis</dt>
              <dd className={styles.value}>
                <time dateTime={user.createdAt}>
                  {memberSinceFormat.format(new Date(user.createdAt))}
                </time>
              </dd>
            </div>
          </dl>
        </section>
      )}

      <section className={styles.card} aria-labelledby={usernameTitleId}>
        <h2 id={usernameTitleId} className={styles.cardTitle}>
          Modifier le pseudo
        </h2>
        <p className={styles.note}>Le pseudo est visible par les autres joueurs.</p>

        {formError !== null && (
          <p ref={formErrorRef} className={styles.alert} role="alert" tabIndex={-1}>
            {formError}
          </p>
        )}

        <form
          className={styles.form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <TextField
            ref={usernameRef}
            label="Pseudo"
            name="username"
            required
            value={username}
            onChange={setUsername}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            help={USERNAME_HELP}
            error={usernameError}
          />
          <Button type="submit" className={styles.action} isLoading={isSaving}>
            Enregistrer
          </Button>
        </form>
      </section>
    </div>
  );
}
