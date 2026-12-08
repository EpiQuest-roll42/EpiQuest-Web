import { useEffect, useId, useRef } from 'react';
import { Check, Circle } from 'lucide-react';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { useRegister } from '../viewModels/useRegister';
import { USERNAME_HELP } from '../viewModels/usernameRules';
import styles from './RegisterView.module.css';

const STRENGTH_SEGMENTS = [1, 2, 3, 4] as const;

export function RegisterView() {
  const {
    username,
    setUsername,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    usernameError,
    emailError,
    passwordError,
    confirmPasswordError,
    formError,
    passwordStrength,
    isSubmitting,
    focusRequest,
    submit,
  } = useRegister();
  const usernameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);
  const strengthId = useId();
  const requirementsId = useId();

  useEffect(() => {
    if (focusRequest === null) {
      return;
    }
    const targets = {
      username: usernameRef,
      email: emailRef,
      password: passwordRef,
      confirmPassword: confirmPasswordRef,
      form: formErrorRef,
    };
    targets[focusRequest.target].current?.focus();
  }, [focusRequest]);

  return (
    <>
      <h1 className={styles.title} tabIndex={-1}>
        Créer un compte
      </h1>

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
          submit();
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
          help={USERNAME_HELP}
          error={usernameError}
        />

        <TextField
          ref={emailRef}
          label="Adresse e-mail"
          type="email"
          name="email"
          required
          value={email}
          onChange={setEmail}
          autoComplete="email"
          error={emailError}
        />

        <TextField
          ref={passwordRef}
          label="Mot de passe"
          type="password"
          name="password"
          required
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          help="12 à 128 caractères."
          describedBy={`${strengthId} ${requirementsId}`}
          error={passwordError}
        />

        <div className={styles.strength} data-level={passwordStrength.level}>
          <div className={styles.strengthBar} aria-hidden="true">
            {STRENGTH_SEGMENTS.map((segment) => (
              <span
                key={segment}
                className={
                  segment <= passwordStrength.level
                    ? `${styles.strengthSegment} ${styles.strengthSegmentFilled}`
                    : styles.strengthSegment
                }
              />
            ))}
          </div>
          <p id={strengthId} className={styles.strengthLabel} aria-live="polite">
            {passwordStrength.label !== null && (
              <>
                <span className="visually-hidden">Robustesse du mot de passe : </span>
                {passwordStrength.label}
              </>
            )}
          </p>
        </div>

        <ul id={requirementsId} className={styles.requirements}>
          {passwordStrength.requirements.map((requirement) => (
            <li
              key={requirement.label}
              className={
                requirement.isMet
                  ? `${styles.requirement} ${styles.requirementMet}`
                  : styles.requirement
              }
            >
              {requirement.isMet ? (
                <Check className={styles.requirementIcon} aria-hidden="true" />
              ) : (
                <Circle className={styles.requirementIcon} aria-hidden="true" />
              )}
              {requirement.label} ({requirement.isMet ? 'validé' : 'manquant'})
            </li>
          ))}
        </ul>

        <TextField
          ref={confirmPasswordRef}
          label="Confirmer le mot de passe"
          type="password"
          name="confirmPassword"
          required
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          error={confirmPasswordError}
        />

        <Button type="submit" className={styles.submit} isLoading={isSubmitting}>
          Créer mon compte
        </Button>
      </form>

      <p className={styles.signin}>
        Déjà un compte ? <a href="/connexion">Se connecter</a>
      </p>
    </>
  );
}
