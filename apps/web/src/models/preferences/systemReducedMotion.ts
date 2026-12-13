const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export interface SystemReducedMotion {
  read(): boolean;
  subscribe(onChange: () => void): () => void;
}

function getReducedMotionQuery(): MediaQueryList | null {
  if (typeof window.matchMedia !== 'function') {
    return null;
  }

  try {
    return window.matchMedia(REDUCED_MOTION_QUERY);
  } catch {
    return null;
  }
}

export const systemReducedMotion: SystemReducedMotion = {
  read() {
    return getReducedMotionQuery()?.matches ?? false;
  },
  subscribe(onChange) {
    const query = getReducedMotionQuery();
    if (query === null) {
      return () => {};
    }

    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  },
};
