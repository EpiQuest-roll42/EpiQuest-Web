import { useState } from 'react';
import { useNavigate } from 'react-router';
import { noFieldErrors, useFocusRequest, type FieldErrors, type FocusRequest } from './formErrors';

const INVITATION_CODE_FIELDS = ['invitationCode'] as const;
type InvitationCodeField = (typeof INVITATION_CODE_FIELDS)[number];
const NO_FIELD_ERRORS = noFieldErrors(INVITATION_CODE_FIELDS);

export const INVITATION_CODE_REQUIRED_MESSAGE = 'Saisis le code d’invitation.';

export interface InvitationCodeFormState {
  invitationCode: string;
  setInvitationCode: (invitationCode: string) => void;
  invitationCodeError: string | null;
  focusRequest: FocusRequest<InvitationCodeField> | null;
  submit: () => void;
}

export function invitationCodeFrom(input: string): string {
  const trimmed = input.trim();
  return trimmed.slice(trimmed.lastIndexOf('#') + 1).trim();
}

export function useInvitationCodeForm(): InvitationCodeFormState {
  const navigate = useNavigate();
  const [invitationCode, setInvitationCode] = useState('');
  const [checkErrors, setCheckErrors] = useState<FieldErrors<InvitationCodeField>>(NO_FIELD_ERRORS);
  const focusRequest = useFocusRequest(checkErrors, null, INVITATION_CODE_FIELDS);

  function submit() {
    const code = invitationCodeFrom(invitationCode);
    if (code === '') {
      setCheckErrors({ invitationCode: INVITATION_CODE_REQUIRED_MESSAGE });
      return;
    }
    setCheckErrors(NO_FIELD_ERRORS);
    void navigate({ pathname: '/rejoindre', hash: code });
  }

  return {
    invitationCode,
    setInvitationCode,
    invitationCodeError: checkErrors.invitationCode,
    focusRequest,
    submit,
  };
}
