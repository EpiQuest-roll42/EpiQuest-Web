import type { ReactNode, Ref, RefObject } from 'react';
import { Button, type ButtonVariant } from './Button';
import { Dialog } from './Dialog';
import { Form } from './Form';
import { FormAlert } from './FormAlert';

export interface FormDialogProps {
  title: string;
  description?: string;
  onClose: () => void;
  initialFocus: RefObject<HTMLElement | null>;
  formError: string | null;
  formErrorRef: Ref<HTMLParagraphElement>;
  onSubmit: () => void;
  submitLabel: string;
  submitVariant?: ButtonVariant;
  isPending: boolean;
  children: ReactNode;
}

export function FormDialog({
  title,
  description,
  onClose,
  initialFocus,
  formError,
  formErrorRef,
  onSubmit,
  submitLabel,
  submitVariant = 'primary',
  isPending,
  children,
}: FormDialogProps) {
  return (
    <Dialog title={title} description={description} onClose={onClose} initialFocus={initialFocus}>
      <FormAlert ref={formErrorRef} message={formError} />
      <Form className="stack" onSubmit={onSubmit}>
        {children}
        <div className="dialog__actions">
          <Button type="submit" variant={submitVariant} isLoading={isPending}>
            {submitLabel}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
        </div>
      </Form>
    </Dialog>
  );
}
