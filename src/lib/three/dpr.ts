/** Device-pixel-ratio policy for WebGL canvases (pure; unit-tested). */
export const DPR_MAX_FINE = 1.75;
export const DPR_MAX_COARSE = 1.25;

export function clampDpr(devicePixelRatio: number, coarsePointer: boolean): number {
  const raw = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(raw, coarsePointer ? DPR_MAX_COARSE : DPR_MAX_FINE);
}

/** Current clamped DPR for this device. */
export function getRenderDpr(): number {
  if (typeof window === 'undefined') return 1;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return clampDpr(window.devicePixelRatio, coarse);
}
