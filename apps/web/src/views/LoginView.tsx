import { useRef } from 'react';
import { useLogin } from '../viewModels/useLogin';
import { Button } from '../components/Button';
import { Form } from '../components/Form';
import { FormAlert } from '../components/FormAlert';
import { TextField } from '../components/TextField';
import { useRequestedFocus } from '../components/useRequestedFocus';
import authForm from './AuthForm.module.css';
import { EmailField } from './fields';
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

  useRequestedFocus(focusRequest, { email: emailRef, password: passwordRef, form: formErrorRef });

  return (
    <>
      <h1 className={authForm.title} tabIndex={-1}>
        Connexion
      </h1>

      <p className={styles.subtitle}>Content de te revoir, aventurier.</p>

      <FormAlert ref={formErrorRef} className={authForm.alert} message={formError} />

      <Form className={`${authForm.form} ${styles.form}`} onSubmit={submit}>
        <EmailField ref={emailRef} value={email} onChange={setEmail} error={emailError} />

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

        <Button type="submit" className={authForm.submit} isLoading={isSubmitting}>
          Se connecter
        </Button>
      </Form>

      <div className={styles.signup}>
        <p className={styles.divider}>Pas encore de compte ?</p>

        <a className="button button--secondary" href="/inscription">
          Créer un compte
        </a>
      </div>
    </>
  );
}
