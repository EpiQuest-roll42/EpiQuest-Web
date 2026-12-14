import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog } from '../components/Dialog';
import { FormDialog } from '../components/FormDialog';
import { expectNoAxeViolationsInBothPalettes } from './axeHelpers';

function DialogDemo({ onClose = () => {} }: { onClose?: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const fieldRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Ouvrir
      </button>
      {isOpen && (
        <Dialog
          title="Supprimer mon compte ?"
          description="Cette action est définitive."
          initialFocus={fieldRef}
          onClose={() => {
            onClose();
            setIsOpen(false);
          }}
        >
          <label>
            Mot de passe actuel
            <input ref={fieldRef} type="password" />
          </label>
        </Dialog>
      )}
    </>
  );
}

async function openDialog(onClose?: () => void) {
  const user = userEvent.setup();
  render(<DialogDemo onClose={onClose} />);
  await user.click(screen.getByRole('button', { name: 'Ouvrir' }));
  return user;
}

describe('Dialog', () => {
  it('opens as a modal dialog named by its title and described by its text', async () => {
    await openDialog();

    const dialog = screen.getByRole('dialog', { name: 'Supprimer mon compte ?' });
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveAccessibleDescription('Cette action est définitive.');
    expect(screen.getByRole('heading', { level: 2, name: 'Supprimer mon compte ?' })).toBeVisible();
  });

  it('puts the focus on the requested element when it opens', async () => {
    await openDialog();

    expect(screen.getByLabelText('Mot de passe actuel')).toHaveFocus();
  });

  it('closes with Escape and gives the focus back to the button that opened it', async () => {
    const onClose = vi.fn();
    const user = await openDialog(onClose);

    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ouvrir' })).toHaveFocus();
  });

  it('closes on the close request of the browser', async () => {
    const onClose = vi.fn();
    await openDialog(onClose);

    const cancel = new Event('cancel', { cancelable: true });
    screen.getByRole('dialog').dispatchEvent(cancel);

    expect(cancel.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('has no axe violations in both palettes', async () => {
    await openDialog();

    await expectNoAxeViolationsInBothPalettes(document.body);
  });
});

describe('FormDialog', () => {
  function FormDialogDemo({ onSubmit = () => {}, onClose = () => {}, isPending = false }) {
    const fieldRef = useRef<HTMLInputElement>(null);
    const errorRef = useRef<HTMLParagraphElement>(null);
    return (
      <FormDialog
        title="Changer d'adresse e-mail"
        onClose={onClose}
        initialFocus={fieldRef}
        formError="Trop de tentatives, réessayez plus tard."
        formErrorRef={errorRef}
        onSubmit={onSubmit}
        submitLabel="Enregistrer l'adresse"
        isPending={isPending}
      >
        <label>
          Nouvelle adresse e-mail
          <input ref={fieldRef} type="email" />
        </label>
      </FormDialog>
    );
  }

  it('submits with Enter and cancels with its button', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onClose = vi.fn();
    render(<FormDialogDemo onSubmit={onSubmit} onClose={onClose} />);

    await user.type(screen.getByLabelText('Nouvelle adresse e-mail'), 'a@example.test{Enter}');
    expect(onSubmit).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows the error of the form and keeps the submit button focusable while sending', () => {
    render(<FormDialogDemo isPending />);

    expect(screen.getByRole('alert')).toHaveTextContent('Trop de tentatives, réessayez plus tard.');
    expect(screen.getByRole('button', { name: "Enregistrer l'adresse" })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });
});

describe('dialog shim of the tests', () => {
  it('opens and closes a dialog as a browser would', () => {
    const dialog = document.createElement('dialog');
    const onClose = vi.fn();
    dialog.addEventListener('close', onClose);

    dialog.showModal();
    expect(dialog).toHaveAttribute('open');
    dialog.close();

    expect(dialog).not.toHaveAttribute('open');
    expect(onClose).toHaveBeenCalledOnce();
  });
});
