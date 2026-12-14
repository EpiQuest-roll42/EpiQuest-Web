import { PasswordField, type PasswordFieldProps } from '../components/PasswordField';
import { TextField, type TextFieldProps } from '../components/TextField';
import { PASSWORD_HELP } from '../viewModels/passwordStrength';
import { USERNAME_HELP } from '../viewModels/usernameRules';

type PresetProps = Omit<
  TextFieldProps,
  'label' | 'name' | 'type' | 'required' | 'autoComplete' | 'autoCapitalize' | 'spellCheck'
>;

type PasswordPresetProps = Omit<
  PasswordFieldProps,
  'label' | 'name' | 'required' | 'autoComplete' | 'help'
>;

export function EmailField(props: PresetProps) {
  return (
    <TextField
      label="Adresse e-mail"
      type="email"
      name="email"
      required
      autoComplete="email"
      {...props}
    />
  );
}

export function UsernameField(props: Omit<PresetProps, 'help'>) {
  return (
    <TextField
      label="Pseudo"
      name="username"
      required
      autoComplete="username"
      autoCapitalize="none"
      spellCheck={false}
      help={USERNAME_HELP}
      {...props}
    />
  );
}

export function InvitationCodeField(props: PresetProps) {
  return (
    <TextField
      label="Code d'invitation"
      name="invitationCode"
      required
      autoComplete="off"
      autoCapitalize="characters"
      spellCheck={false}
      {...props}
    />
  );
}

export function CurrentPasswordField(props: PasswordPresetProps) {
  return (
    <PasswordField
      label="Mot de passe actuel"
      name="currentPassword"
      required
      autoComplete="current-password"
      {...props}
    />
  );
}

export function NewPasswordField(props: PasswordPresetProps) {
  return (
    <PasswordField
      label="Nouveau mot de passe"
      name="newPassword"
      required
      autoComplete="new-password"
      help={PASSWORD_HELP}
      {...props}
    />
  );
}
