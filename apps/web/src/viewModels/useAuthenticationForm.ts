import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import type { CurrentUser } from '../models/api/schema';
import { getSafeReturnTo } from './returnTo';
import { useFormMutation, type FormMutation, type FormMutationOptions } from './useFormMutation';
import { currentUserQueryKey, useSession } from './useSession';

export function useAuthenticationForm<F extends string, Input>(
  options: Omit<FormMutationOptions<F, Input, CurrentUser>, 'onSuccess'>,
): FormMutation<F, Input> {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, error: sessionError } = useSession();
  const returnTo = getSafeReturnTo(location.state);

  const form = useFormMutation({
    ...options,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: currentUserQueryKey }),
  });

  useEffect(() => {
    if (isAuthenticated) {
      void navigate(returnTo, { replace: true });
    }
  }, [isAuthenticated, navigate, returnTo]);

  return { ...form, formError: form.formError ?? sessionError };
}
