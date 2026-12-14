import type { Ref } from 'react';

export interface FormAlertProps {
  message: string | null;
  ref?: Ref<HTMLParagraphElement>;
  className?: string;
}

export function FormAlert({ message, ref, className }: FormAlertProps) {
  if (message === null) {
    return null;
  }
  return (
    <p
      ref={ref}
      className={['error-alert', className].filter(Boolean).join(' ')}
      role="alert"
      tabIndex={-1}
    >
      {message}
    </p>
  );
}
