import { useSyncExternalStore } from 'react';

export const MAP_PALETTE = {
  cellVisible: '--bg-surface',
  cellExplored: '--bg-raised',
  hatchExplored: '--text-primary',
  cellHidden: '--bg-fog',
  hatchHidden: '--border-default',
  gridLine: '--border-default',
  wall: '--text-primary',
  door: '--accent-default',
  area: '--accent-default',
  decor: '--accent-default',
  decorRing: '--text-on-accent',
  ally: '--team-ally',
  enemy: '--team-enemy',
  tokenText: '--text-on-accent',
  tokenRing: '--text-primary',
  wounded: '--state-warning',
} as const satisfies Record<string, `--${string}`>;

export type MapPalette = Record<keyof typeof MAP_PALETTE, string>;

const DARK_QUERY = '(prefers-color-scheme: dark)';

function subscribe(onChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const media = window.matchMedia?.(DARK_QUERY);
  media?.addEventListener('change', onChange);
  return () => {
    observer.disconnect();
    media?.removeEventListener('change', onChange);
  };
}

function themeSignature(): string {
  if (typeof window === 'undefined') {
    return 'server';
  }
  const theme = document.documentElement.getAttribute('data-theme') ?? 'system';
  const dark = window.matchMedia?.(DARK_QUERY).matches === true ? 'dark' : 'light';
  return `${theme}:${dark}`;
}

export function resolveMapPalette(root: HTMLElement): MapPalette {
  const probe = document.createElement('span');
  probe.hidden = true;
  root.append(probe);
  const entries = Object.entries(MAP_PALETTE).map(([key, variable]) => {
    probe.style.color = `var(${variable})`;
    return [key, getComputedStyle(probe).color];
  });
  probe.remove();
  return Object.fromEntries(entries) as MapPalette;
}

const palettes = new Map<string, MapPalette>();

function paletteFor(signature: string): MapPalette {
  const cached = palettes.get(signature);
  if (cached !== undefined) {
    return cached;
  }
  const palette = resolveMapPalette(document.body);
  palettes.set(signature, palette);
  return palette;
}

export function useMapPalette(): MapPalette {
  return paletteFor(useSyncExternalStore(subscribe, themeSignature, () => 'server'));
}
