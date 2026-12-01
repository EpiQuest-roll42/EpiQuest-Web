import { useEffect, useRef } from 'react';
import { useLogin } from '../viewModels/useLogin';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import styles from './LoginView.module.css';

export function LoginView() {
  const {
    email,
    setEmail,
    password,
    setPassword,
    emailError,
    passwordError,
    formError,
    isSubmitting,
    focusRequest,
    submit,
  } = useLogin();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (focusRequest === null) {
      return;
    }
    const targets = { email: emailRef, password: passwordRef, form: formErrorRef };
    targets[focusRequest.target].current?.focus();
  }, [focusRequest]);

  return (
    <>
      <h1 className={styles.title} tabIndex={-1}>
        Connexion
      </h1>

      <p className={styles.subtitle}>Content de te revoir, aventurier.</p>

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
          autoComplete="current-password"
          error={passwordError}
        />

        <Button type="submit" className={styles.submit} isLoading={isSubmitting}>
          Se connecter
        </Button>
      </form>

      <div className={styles.signup}>
        <p className={styles.divider}>Pas encore de compte ?</p>

        <a className="button button--secondary" href="/inscription">
          Créer un compte
        </a>
      </div>
    </>
  );
}
