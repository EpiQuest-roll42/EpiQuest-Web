import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useRepositories } from '../app/repositoriesContext';
import type { CreateCharacterInput } from '../models/api/schema';
import { characterCreationPath } from './campaignPaths';
import { checkLength } from './fieldChecks';
import { SAVE_FAILED_MESSAGE, type FocusRequest } from './formErrors';
import { useFormMutation } from './useFormMutation';
import { characterQueryKey } from './useCharacterSheet';
import { myCharactersQueryKey } from './useProfile';

export const CHARACTER_NAME_HELP = '1 à 60 caractères. Modifiable plus tard.';
export const CREATE_CHARACTER_FAILED_MESSAGE = SAVE_FAILED_MESSAGE;

const NAME_FIELDS = ['name'] as const satisfies readonly (keyof CreateCharacterInput)[];
const NAME_LENGTH = { min: 1, max: 60 };

type NameFormField = (typeof NAME_FIELDS)[number];
type NameInput = Record<NameFormField, string>;
export type NewCharacterFocusRequest = FocusRequest<NameFormField>;

export interface NewCharacterState {
  name: string;
  setName: (name: string) => void;
  nameError: string | null;
  formError: string | null;
  isCreating: boolean;
  focusRequest: NewCharacterFocusRequest | null;
  create: () => void;
}

export function checkCharacterName(name: string): string | null {
  return checkLength('name', name, NAME_LENGTH);
}

function checkFields(input: NameInput) {
  return { name: checkCharacterName(input.name) };
}

export function useNewCharacter(): NewCharacterState {
  const { characters } = useRepositories();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState('');

  const form = useFormMutation({
    fields: NAME_FIELDS,
    check: checkFields,
    send: (input: NameInput) => characters.create(input),
    onSuccess: (character) => {
      queryClient.setQueryData(characterQueryKey(character.id), character);
      void queryClient.invalidateQueries({ queryKey: myCharactersQueryKey });
      void navigate(characterCreationPath(character.id, 'espece'));
    },
    messages: { fallback: CREATE_CHARACTER_FAILED_MESSAGE },
  });

  return {
    name,
    setName,
    nameError: form.fieldErrors.name,
    formError: form.formError,
    isCreating: form.isPending,
    focusRequest: form.focusRequest,
    create: () => form.submit({ name: name.trim() }),
  };
}
