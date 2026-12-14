import { useCallback, useMemo, useRef, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { createDiceAnimationStorage } from '../models/preferences/diceAnimationStorage';
import type { DiceAnimationStorage } from '../models/preferences/diceAnimationStorage';
import type { DiceThrow } from '../viewModels/diceThrow';
import { DiceAnimationContext } from './diceAnimationContext';
import type { DiceAnimationContextValue, DiceThrowRequest } from './diceAnimationContext';

const defaultStorage = createDiceAnimationStorage(() => window.localStorage);

export function DiceAnimationProvider({
  storage = defaultStorage,
  children,
}: PropsWithChildren<{ storage?: DiceAnimationStorage }>) {
  const [enabled, setEnabledState] = useState(() => storage.read());
  const [request, setRequest] = useState<DiceThrowRequest | null>(null);
  const nextId = useRef(0);

  const throwDice = useCallback(
    (diceThrow: DiceThrow) => {
      if (!enabled || diceThrow.dice.length === 0) {
        return;
      }
      nextId.current += 1;
      setRequest({ ...diceThrow, id: nextId.current });
    },
    [enabled],
  );
  const finish = useCallback((id: number) => {
    setRequest((current) => (current?.id === id ? null : current));
  }, []);
  const setEnabled = useCallback(
    (value: boolean) => {
      setEnabledState(value);
      storage.write(value);
      if (!value) {
        setRequest(null);
      }
    },
    [storage],
  );

  const value = useMemo<DiceAnimationContextValue>(
    () => ({ request, enabled, throwDice, finish, setEnabled }),
    [enabled, finish, request, setEnabled, throwDice],
  );

  return <DiceAnimationContext.Provider value={value}>{children}</DiceAnimationContext.Provider>;
}
