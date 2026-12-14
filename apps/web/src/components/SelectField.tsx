import { useId, type Ref } from 'react';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  className?: string;
  help?: string;
  disabled?: boolean;
  ref?: Ref<HTMLSelectElement>;
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  className,
  help,
  disabled,
  ref,
}: SelectFieldProps) {
  const id = useId();
  const helpId = useId();
  return (
    <div className={['field', className].filter(Boolean).join(' ')}>
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      {help === undefined ? null : (
        <p id={helpId} className="field__help">
          {help}
        </p>
      )}
      <select
        ref={ref}
        id={id}
        disabled={disabled}
        aria-describedby={help === undefined ? undefined : helpId}
        className="field__input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
