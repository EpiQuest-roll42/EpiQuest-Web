import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';

export interface DialogProps {
  title: string;
  description?: string;
  onClose: () => void;
  initialFocus: RefObject<HTMLElement | null>;
  children: ReactNode;
}

export function Dialog({ title, description, onClose, initialFocus, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [opener] = useState(() => document.activeElement);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }
    dialog.showModal();
    initialFocus.current?.focus();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement) {
        opener.focus();
      }
    };
  }, [initialFocus, opener]);

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby={titleId}
      aria-describedby={description === undefined ? undefined : descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className="stack">
        <h2 id={titleId}>{title}</h2>
        {description !== undefined && <p id={descriptionId}>{description}</p>}
        {children}
      </div>
    </dialog>
  );
}
