import { CircleAlert } from 'lucide-react';
import { useId, type Ref, type TextareaHTMLAttributes } from 'react';

type ManagedAttributes =
  | 'id'
  | 'value'
  | 'onChange'
  | 'required'
  | 'children'
  | 'aria-invalid'
  | 'aria-describedby'
  | 'aria-label'
  | 'aria-labelledby';

export interface TextAreaFieldProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  ManagedAttributes
> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  help?: string;
  error?: string | null;
  ref?: Ref<HTMLTextAreaElement>;
}

export function TextAreaField({
  label,
  value,
  onChange,
  required = false,
  help,
  error,
  className,
  ref,
  rows = 4,
  ...nativeProps
}: TextAreaFieldProps) {
  const id = useId();
  const helpId = `${id}-aide`;
  const errorId = `${id}-erreur`;
  const describedBy =
    [help ? helpId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  const classes = ['field', error ? 'field--invalid' : null, className].filter(Boolean).join(' ');

  return (
    <div className={classes}>
      <label className="field__label" htmlFor={id}>
        {label}
        {required && (
          <span className="field__required" aria-hidden="true">
            {' '}
            (obligatoire)
          </span>
        )}
      </label>
      <textarea
        {...nativeProps}
        ref={ref}
        id={id}
        className="field__input field__input--multiline"
        rows={rows}
        value={value}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
      />
      {help && (
        <p id={helpId} className="field__help">
          {help}
        </p>
      )}
      {error && (
        <p id={errorId} className="field__error">
          <CircleAlert className="field__error-icon" aria-hidden="true" size="1em" />
          {error}
        </p>
      )}
    </div>
  );
}
