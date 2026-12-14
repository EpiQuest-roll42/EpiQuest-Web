export function canAnimateDice(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    typeof window.WebGL2RenderingContext === 'function'
  );
}
