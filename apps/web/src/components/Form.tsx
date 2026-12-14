import type { FormHTMLAttributes } from 'react';

type ManagedAttributes = 'noValidate' | 'onSubmit';

export interface FormProps extends Omit<FormHTMLAttributes<HTMLFormElement>, ManagedAttributes> {
  onSubmit: () => void;
}

export function Form({ onSubmit, children, ...nativeProps }: FormProps) {
  return (
    <form
      {...nativeProps}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {children}
    </form>
  );
}
