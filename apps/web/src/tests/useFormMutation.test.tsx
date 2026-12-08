import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { checkRequired } from '../viewModels/fieldChecks';
import { useFormMutation } from '../viewModels/useFormMutation';
import { apiError } from './fixtures';
import { renderViewModel } from './renderViewModel';

const FIELDS = ['name', 'confirmation'] as const;
const API_FIELDS = ['name'] as const;
const MESSAGES = { fallback: 'Envoi impossible.' };

interface Input {
  name: string;
  confirmation: string;
}

function renderForm(send: (input: Input) => Promise<string>) {
  return renderViewModel(() =>
    useFormMutation({
      fields: FIELDS,
      apiFields: API_FIELDS,
      check: (input: Input) => ({
        name: checkRequired('name', input.name),
        confirmation: checkRequired('confirmation', input.confirmation),
      }),
      send,
      messages: MESSAGES,
    }),
  );
}

describe('useFormMutation', () => {
  it('sends nothing while a field is in error, and asks for the focus on the first one', () => {
    const send = vi.fn(async () => 'ok');
    const { result } = renderForm(send);

    act(() => result.current.submit({ name: '', confirmation: '' }));

    expect(send).not.toHaveBeenCalled();
    expect(result.current.fieldErrors).toEqual({
      name: 'Ce champ est obligatoire.',
      confirmation: 'Ce champ est obligatoire.',
    });
    expect(result.current.focusRequest).toEqual({ target: 'name' });
  });

  it('shows the field errors of the API only on the fields the API knows', async () => {
    const { result } = renderForm(async () => {
      throw apiError(400, [
        { field: 'name', code: 'already_taken' },
        { field: 'confirmation', code: 'invalid_format' },
      ]);
    });

    act(() => result.current.submit({ name: 'Mira', confirmation: 'Mira' }));

    await waitFor(() =>
      expect(result.current.fieldErrors.name).toBe('Cette valeur est déjà utilisée.'),
    );
    expect(result.current.fieldErrors.confirmation).toBeNull();
    expect(result.current.formError).toBeNull();
  });

  it('shows the other failures in the message of the form', async () => {
    const { result } = renderForm(async () => {
      throw apiError(500);
    });

    act(() => result.current.submit({ name: 'Mira', confirmation: 'Mira' }));

    await waitFor(() => expect(result.current.formError).toBe('Envoi impossible.'));
    expect(result.current.focusRequest).toEqual({ target: 'form' });
  });

  it('ignores a second submit while the first one is being sent', async () => {
    const send = vi.fn(() => new Promise<string>(() => {}));
    const { result } = renderForm(send);

    act(() => result.current.submit({ name: 'Mira', confirmation: 'Mira' }));
    await waitFor(() => expect(result.current.isPending).toBe(true));
    act(() => result.current.submit({ name: 'Mira', confirmation: 'Mira' }));

    expect(send).toHaveBeenCalledOnce();
  });

  it('forgets the errors of the check and of the last response on reset', async () => {
    const { result } = renderForm(async () => {
      throw apiError(500);
    });
    act(() => result.current.submit({ name: 'Mira', confirmation: 'Mira' }));
    await waitFor(() => expect(result.current.formError).not.toBeNull());

    act(() => result.current.reset());

    expect(result.current.formError).toBeNull();
    expect(result.current.fieldErrors).toEqual({ name: null, confirmation: null });
    expect(result.current.focusRequest).toBeNull();
  });
});
