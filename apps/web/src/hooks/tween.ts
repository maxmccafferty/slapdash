export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Reset view's ease back to the fitted view. */
export const RESET_VIEW_MS = 400;

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Call `frame` with eased progress 0..1 over `durationMs`, once per animation frame, ending
 * on exactly 1. A duration of 0 (reduced motion) calls `frame(1)` at once. Returns a cancel.
 */
export function tween(durationMs: number, frame: (t: number) => void): () => void {
  if (durationMs <= 0 || typeof requestAnimationFrame === 'undefined') {
    frame(1);
    return () => {};
  }
  let id: number | null = null;
  let start: number | null = null;
  const step = (now: number) => {
    start ??= now;
    const t = Math.min(1, (now - start) / durationMs);
    frame(easeInOutCubic(t));
    id = t < 1 ? requestAnimationFrame(step) : null;
  };
  id = requestAnimationFrame(step);
  return () => {
    if (id !== null) cancelAnimationFrame(id);
    id = null;
  };
}
