import { act, renderHook } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { describe, expect, it } from 'vitest';
import { RouteStatusProvider } from '../app/RouteStatusProvider';
import { useRouteAnnouncement, useRouteStatusMessage } from '../app/routeStatusHooks';

function wrapper({ children }: PropsWithChildren) {
  return <RouteStatusProvider>{children}</RouteStatusProvider>;
}

function renderAnnouncers() {
  return renderHook(
    () => ({
      first: useRouteAnnouncement(),
      second: useRouteAnnouncement(),
      message: useRouteStatusMessage(),
    }),
    { wrapper },
  );
}

describe('route status', () => {
  it('announces the message of a screen, and nothing once it is cleared', () => {
    const { result } = renderAnnouncers();

    act(() => result.current.first('Pseudo enregistré.'));
    expect(result.current.message).toBe('Pseudo enregistré.');

    act(() => result.current.first(''));
    expect(result.current.message).toBe('');
  });

  it('shows the latest message, even from a part of the screen that spoke before', () => {
    const { result } = renderAnnouncers();

    act(() => result.current.first('Adresse e-mail modifiée.'));
    act(() => result.current.second('Mot de passe modifié.'));
    expect(result.current.message).toBe('Mot de passe modifié.');

    act(() => result.current.first('Aucun changement à enregistrer.'));
    expect(result.current.message).toBe('Aucun changement à enregistrer.');
  });
});
