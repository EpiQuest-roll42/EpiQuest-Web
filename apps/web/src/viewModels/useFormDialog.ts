import { useState } from 'react';

export interface FormDialog {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  finish: () => void;
}

export function useFormDialog({
  isPending,
  onOpen,
}: {
  isPending: boolean;
  onOpen: () => void;
}): FormDialog {
  const [isOpen, setIsOpen] = useState(false);

  return {
    isOpen,
    open: () => {
      onOpen();
      setIsOpen(true);
    },
    close: () => {
      if (!isPending) {
        setIsOpen(false);
      }
    },
    finish: () => setIsOpen(false),
  };
}
