import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Form } from '../components/Form';
import { FormAlert } from '../components/FormAlert';
import { useRequestedFocus } from '../components/useRequestedFocus';

describe('Form', () => {
  it('turns off the browser validation, whose bubbles are not read reliably', () => {
    render(
      <Form aria-label="Pseudo" onSubmit={() => {}}>
        <input required aria-label="Pseudo" />
      </Form>,
    );

    expect(screen.getByRole('form', { name: 'Pseudo' })).toHaveAttribute('novalidate');
  });

  it('calls onSubmit with Enter, without reloading the page', async () => {
    const onSubmit = vi.fn();
    const submitted = vi.fn((event: SubmitEvent) => event.defaultPrevented);
    document.addEventListener('submit', submitted);
    render(
      <Form onSubmit={onSubmit}>
        <input aria-label="Pseudo" />
      </Form>,
    );

    await userEvent.setup().type(screen.getByRole('textbox', { name: 'Pseudo' }), 'Mira{Enter}');

    document.removeEventListener('submit', submitted);
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(submitted).toHaveReturnedWith(true);
  });
});

describe('FormAlert', () => {
  it('shows nothing without a message', () => {
    const { container } = render(<FormAlert message={null} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('announces the message, which can take the focus without entering the tab order', () => {
    render(<FormAlert message="Trop de tentatives." className="extra" />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Trop de tentatives.');
    expect(alert).toHaveAttribute('tabindex', '-1');
    expect(alert).toHaveClass('error-alert', 'extra');
  });
});

function FocusProbe({ request }: { request: { target: 'name' | 'form' } | null }) {
  const nameRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLParagraphElement>(null);
  useRequestedFocus(request, { name: nameRef, form: formRef });
  return (
    <>
      <input ref={nameRef} aria-label="Nom" />
      <p ref={formRef} tabIndex={-1}>
        Message
      </p>
      <input aria-label="Autre" />
    </>
  );
}

describe('useRequestedFocus', () => {
  it('moves the focus to the requested target, once per request', async () => {
    const request = { target: 'name' } as const;
    const { rerender } = render(<FocusProbe request={request} />);
    expect(screen.getByRole('textbox', { name: 'Nom' })).toHaveFocus();

    await userEvent.setup().click(screen.getByRole('textbox', { name: 'Autre' }));
    rerender(<FocusProbe request={request} />);
    expect(screen.getByRole('textbox', { name: 'Autre' })).toHaveFocus();

    rerender(<FocusProbe request={{ target: 'form' }} />);
    expect(screen.getByText('Message')).toHaveFocus();
  });

  it('leaves the focus alone without a request', () => {
    render(<FocusProbe request={null} />);

    expect(document.body).toHaveFocus();
  });
});
