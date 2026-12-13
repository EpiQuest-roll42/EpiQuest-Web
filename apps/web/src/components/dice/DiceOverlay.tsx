import { useEffect, useRef } from 'react';
import type { DiceOverlayDie } from './diceTypes';
import type { DiceColors, DiceScene } from './diceScene';
import { canAnimateDice } from './diceSupport';
import styles from './DiceOverlay.module.css';

export interface DiceOverlayRequest {
  id: number;
  dice: readonly DiceOverlayDie[];
}

export interface DiceOverlayProps {
  request: DiceOverlayRequest | null;
  onFinish(id: number): void;
}

const INTERRUPTING_EVENTS = ['keydown', 'pointerdown'] as const;

function diceColors(): DiceColors {
  const style = getComputedStyle(document.documentElement);
  return {
    body: style.getPropertyValue('--accent-default').trim(),
    text: style.getPropertyValue('--text-on-accent').trim(),
  };
}

export function DiceOverlay({ request, onFinish }: DiceOverlayProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Promise<DiceScene | null> | null>(null);
  const finishRef = useRef(onFinish);

  useEffect(() => {
    finishRef.current = onFinish;
  }, [onFinish]);

  useEffect(
    () => () => {
      void scene.current?.then((loaded) => loaded?.dispose());
    },
    [],
  );

  useEffect(() => {
    if (request === null) {
      return;
    }
    const { id, dice } = request;
    const element = canvas.current;
    if (element === null || !canAnimateDice()) {
      finishRef.current(id);
      return;
    }
    let active = true;
    const interrupt = () => {
      if (active) {
        active = false;
        void scene.current?.then((loaded) => loaded?.stop());
        finishRef.current(id);
      }
    };
    for (const event of INTERRUPTING_EVENTS) {
      window.addEventListener(event, interrupt, { capture: true, passive: true });
    }
    scene.current ??= import('./diceScene')
      .then(({ createDiceScene }) => createDiceScene(element))
      .catch(() => null);
    void scene.current.then(async (loaded) => {
      if (!active) {
        return;
      }
      if (loaded !== null) {
        await loaded.play(dice, diceColors());
      }
      if (active) {
        active = false;
        finishRef.current(id);
      }
    });
    return () => {
      for (const event of INTERRUPTING_EVENTS) {
        window.removeEventListener(event, interrupt, { capture: true });
      }
      if (active) {
        active = false;
        void scene.current?.then((loaded) => loaded?.stop());
      }
    };
  }, [request]);

  return (
    <canvas ref={canvas} className={styles.overlay} aria-hidden="true" hidden={request === null} />
  );
}
