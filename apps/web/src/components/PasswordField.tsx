import { useState } from 'react';
import { TextField, type TextFieldProps } from './TextField';

export type PasswordFieldProps = Omit<
  TextFieldProps,
  'type' | 'action' | 'spellCheck' | 'autoCapitalize'
>;

export function PasswordField({ label, ...props }: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);
  const toggleText = isVisible ? 'Masquer' : 'Afficher';

  return (
    <TextField
      {...props}
      label={label}
      type={isVisible ? 'text' : 'password'}
      spellCheck={false}
      autoCapitalize="none"
      action={
        <button
          type="button"
          className="field__action"
          aria-label={`${toggleText} : ${label}`}
          onClick={() => setIsVisible((visible) => !visible)}
        >
          {toggleText}
        </button>
      }
    />
  );
}
