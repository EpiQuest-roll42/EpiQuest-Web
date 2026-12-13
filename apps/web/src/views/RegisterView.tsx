import { useId, useRef } from 'react';
import { Button } from '../components/Button';
import { Form } from '../components/Form';
import { FormAlert } from '../components/FormAlert';
import { TextField } from '../components/TextField';
import { useRequestedFocus } from '../components/useRequestedFocus';
import { PASSWORD_HELP } from '../viewModels/passwordStrength';
import { useRegister } from '../viewModels/useRegister';
import authForm from './AuthForm.module.css';
import { EmailField, UsernameField } from './fields';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import styles from './RegisterView.module.css';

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

  useRequestedFocus(focusRequest, {
    username: usernameRef,
    email: emailRef,
    password: passwordRef,
    confirmPassword: confirmPasswordRef,
    form: formErrorRef,
  });

  return (
    <>
      <h1 className={authForm.title} tabIndex={-1}>
        Créer un compte
      </h1>

      <FormAlert ref={formErrorRef} className={authForm.alert} message={formError} />

      <Form className={`${authForm.form} ${styles.form}`} onSubmit={submit}>
        <UsernameField
          ref={usernameRef}
          value={username}
          onChange={setUsername}
          error={usernameError}
        />

        <EmailField ref={emailRef} value={email} onChange={setEmail} error={emailError} />

        <TextField
          ref={passwordRef}
          label="Mot de passe"
          type="password"
          name="password"
          required
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          help={PASSWORD_HELP}
          describedBy={`${strengthId} ${requirementsId}`}
          error={passwordError}
        />

        <PasswordStrengthMeter
          strength={passwordStrength}
          strengthId={strengthId}
          requirementsId={requirementsId}
        />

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

        <Button type="submit" className={authForm.submit} isLoading={isSubmitting}>
          Créer mon compte
        </Button>
      </Form>

      <p className={styles.signin}>
        Déjà un compte ? <a href="/connexion">Se connecter</a>
      </p>
    </>
  );
}
