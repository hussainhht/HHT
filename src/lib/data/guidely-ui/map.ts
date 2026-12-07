/**
 * PCA → SVG scaling for the embedding map. Uniform scale (PCA axes share units, so the
 * neighbourhood geometry is not stretched), centred in the frame, +y drawn upwards.
 */

export interface Pt {
  readonly x: number;
  readonly y: number;
}

export interface FrameSize {
  readonly width: number;
  readonly height: number;
  readonly padding: number;
}

export interface Scaler {
  (p: Pt): Pt;
  readonly scale: number;
}

export function makeScaler(points: readonly Pt[], frame: FrameSize): Scaler {
  const finite = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const xs = finite.map((p) => p.x);
  const ys = finite.map((p) => p.y);
  const minX = finite.length ? Math.min(...xs) : 0;
  const maxX = finite.length ? Math.max(...xs) : 1;
  const minY = finite.length ? Math.min(...ys) : 0;
  const maxY = finite.length ? Math.max(...ys) : 1;
  const spanX = Math.max(maxX - minX, 1e-9);
  const spanY = Math.max(maxY - minY, 1e-9);
  const innerW = Math.max(frame.width - frame.padding * 2, 1);
  const innerH = Math.max(frame.height - frame.padding * 2, 1);
  const scale = Math.min(innerW / spanX, innerH / spanY);
  const offsetX = frame.padding + (innerW - spanX * scale) / 2;
  const offsetY = frame.padding + (innerH - spanY * scale) / 2;

  const fn = (p: Pt): Pt => ({
    x: offsetX + (p.x - minX) * scale,
    y: frame.height - (offsetY + (p.y - minY) * scale),
  });
  return Object.assign(fn, { scale });
}
