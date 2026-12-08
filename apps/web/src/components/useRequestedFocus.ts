import { useEffect, useRef, type RefObject } from 'react';

export type FocusTargets<T extends string> = Record<T, RefObject<HTMLElement | null>>;

export function useRequestedFocus<T extends string>(
  focusRequest: { target: T } | null,
  targets: FocusTargets<T>,
): void {
  const handledRequest = useRef<{ target: T } | null>(null);

  useEffect(() => {
    if (focusRequest === null || focusRequest === handledRequest.current) {
      return;
    }
    handledRequest.current = focusRequest;
    targets[focusRequest.target].current?.focus();
  }, [focusRequest, targets]);
}
