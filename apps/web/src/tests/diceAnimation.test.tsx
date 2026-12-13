import { act, render, renderHook } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DiceAnimationProvider } from '../app/DiceAnimationProvider';
import {
  useDiceAnimation,
  useDiceAnimationPreference,
  useDiceThrowRequest,
} from '../app/diceAnimationHooks';
import { DiceOverlay } from '../components/dice/DiceOverlay';
import type { DiceTerm } from '../models/api/schema';
import { createDiceAnimationStorage } from '../models/preferences/diceAnimationStorage';
import { createFailingStorage, createMemoryStorage } from './storageFixtures';

const D20: DiceTerm = {
  kind: 'dice',
  sign: 'plus',
  count: 1,
  sides: 20,
  keep: null,
  explode: false,
  reroll: null,
  dice: [{ value: 12, kept: true, rerolledFrom: null, fromExplosion: false }],
  subtotal: 12,
};

function renderDice(storage = createDiceAnimationStorage(createMemoryStorage)) {
  const memory = storage;
  function Wrapper({ children }: PropsWithChildren) {
    return <DiceAnimationProvider storage={memory}>{children}</DiceAnimationProvider>;
  }
  return renderHook(
    () => ({
      animate: useDiceAnimation(),
      throwRequest: useDiceThrowRequest(),
      preference: useDiceAnimationPreference(),
    }),
    { wrapper: Wrapper },
  );
}

describe('dice animation', () => {
  it('asks for a throw with the dice of the rolls, then forgets it once finished', () => {
    const { result } = renderDice();

    act(() => result.current.animate([{ terms: [D20] }]));
    const request = result.current.throwRequest.request;

    expect(request?.dice).toHaveLength(1);
    act(() => result.current.throwRequest.finish(request?.id ?? 0));
    expect(result.current.throwRequest.request).toBeNull();
  });

  it('throws nothing for a roll without dice', () => {
    const { result } = renderDice();

    act(() => result.current.animate([{ terms: [{ kind: 'constant', sign: 'plus', value: 3 }] }]));

    expect(result.current.throwRequest.request).toBeNull();
  });

  it('throws nothing once turned off, and remembers the choice', () => {
    const memory = createMemoryStorage();
    const { result } = renderDice(createDiceAnimationStorage(() => memory));

    act(() => result.current.preference.setEnabled(false));
    act(() => result.current.animate([{ terms: [D20] }]));

    expect(result.current.throwRequest.request).toBeNull();
    expect(createDiceAnimationStorage(() => memory).read()).toBe(false);
  });

  it('animates by default, even when the storage is unavailable', () => {
    const storage = createDiceAnimationStorage(createFailingStorage);

    expect(storage.read()).toBe(true);
    expect(() => storage.write(false)).not.toThrow();
  });

  it('does nothing outside the provider, so a view model works without it', () => {
    const { result } = renderHook(() => useDiceAnimation());

    expect(() => result.current([{ terms: [D20] }])).not.toThrow();
  });

  it('finishes at once, without drawing, when the browser cannot animate', () => {
    const onFinish = vi.fn();
    const { container } = render(
      <DiceOverlay
        request={{
          id: 7,
          dice: [{ shape: 'd20', labels: ['12'], resultIndex: 0, kept: true }],
        }}
        onFinish={onFinish}
      />,
    );

    expect(onFinish).toHaveBeenCalledWith(7);
    expect(container.querySelector('canvas')).toHaveAttribute('aria-hidden', 'true');
  });
});
