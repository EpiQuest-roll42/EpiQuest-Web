import { useSyncExternalStore } from 'react';
import { useDiceAnimationPreference } from '../app/diceAnimationHooks';
import { useRouteAnnouncement } from '../app/routeStatusHooks';
import { systemReducedMotion } from '../models/preferences/systemReducedMotion';
import type { SystemReducedMotion } from '../models/preferences/systemReducedMotion';

export interface DiceAnimationSettingState {
  enabled: boolean;
  systemReducesMotion: boolean;
  setEnabled: (enabled: boolean) => void;
}

function getServerReducedMotion(): boolean {
  return false;
}

export function useDiceAnimationSetting(
  reducedMotion: SystemReducedMotion = systemReducedMotion,
): DiceAnimationSettingState {
  const preference = useDiceAnimationPreference();
  const announce = useRouteAnnouncement();
  const systemReducesMotion = useSyncExternalStore(
    reducedMotion.subscribe,
    reducedMotion.read,
    getServerReducedMotion,
  );

  return {
    enabled: preference.enabled,
    systemReducesMotion,
    setEnabled: (enabled) => {
      preference.setEnabled(enabled);
      announce(enabled ? 'Animation des dés activée.' : 'Animation des dés coupée.');
    },
  };
}
