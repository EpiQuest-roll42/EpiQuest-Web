import { TextField, type TextFieldProps } from '../components/TextField';
import { USERNAME_HELP } from '../viewModels/usernameRules';

type PresetProps = Omit<
  TextFieldProps,
  'label' | 'name' | 'type' | 'required' | 'autoComplete' | 'autoCapitalize' | 'spellCheck'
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
