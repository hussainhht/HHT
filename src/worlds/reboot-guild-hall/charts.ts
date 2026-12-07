/**
 * Geometry for the Guild Hall dashboard. No chart library, no DOM: every function is pure and
 * returns SVG path data or coordinates. Ported in spirit from the original app's inline SVG
 * helpers (Research: Reboot Guild Hall §8), simplified to the fictional sample profile.
 */

export interface XpRecord {
  amount: number;
  path: string;
  /** ISO timestamp (UTC). */
  createdAt: string;
}

export interface MonthBucket {
  /** YYYY-MM, UTC. */
  key: string;
  /** Short label, e.g. "Mar". */
  label: string;
  amount: number;
}

export interface XpSeries {
  buckets: MonthBucket[];
  /** Cumulative XP at the end of each bucket. */
  cumulative: number[];
  total: number;
  peak: number;
}

export interface ChartBox {
  w: number;
  h: number;
  pad: { top: number; right: number; bottom: number; left: number };
}

export interface PlottedPoint {
  x: number;
  y: number;
  value: number;
  index: number;
}

export interface AreaPath {
  line: string;
  area: string;
  points: PlottedPoint[];
  max: number;
}

export interface PolarPoint {
  x: number;
  y: number;
}

export interface RingPath {
  track: string;
  value: string;
  /** Degrees, clockwise from 12 o'clock. */
  endAngle: number;
}

export interface QuestInput {
  title: string;
}

export interface QuestNode {
  index: number;
  x: number;
  y: number;
  title: string;
}

export interface QuestLayout {
  path: string;
  nodes: QuestNode[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const round = (n: number): number => Math.round(n * 100) / 100;
const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

/** UTC month key for an ISO date. */
export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

/** Shift a year/month anchor back by `offset` months. */
export function shiftMonth(year: number, month: number, offset: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) - offset;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

/** Aggregate XP records into zero-filled UTC month buckets ending at `anchor` (inclusive). */
export function monthlyBuckets(
  records: readonly XpRecord[],
  months: number,
  anchor: { year: number; month: number },
): MonthBucket[] {
  const span = Math.max(1, Math.trunc(months));
  const totals = new Map<string, number>();
  for (const r of records) {
    const key = monthKey(r.createdAt);
    totals.set(key, (totals.get(key) ?? 0) + r.amount);
  }
  const out: MonthBucket[] = [];
  for (let i = span - 1; i >= 0; i -= 1) {
    const { year, month } = shiftMonth(anchor.year, anchor.month, i);
    const key = `${year}-${String(month).padStart(2, '0')}`;
    out.push({ key, label: MONTHS[month - 1] ?? key, amount: totals.get(key) ?? 0 });
  }
  return out;
}

/** Cumulative XP series for the range ending at `anchor`. */
export function buildXpSeries(
  records: readonly XpRecord[],
  months: number,
  anchor: { year: number; month: number },
): XpSeries {
  const buckets = monthlyBuckets(records, months, anchor);
  const cumulative: number[] = [];
  let running = 0;
  for (const b of buckets) {
    running += b.amount;
    cumulative.push(running);
  }
  const amounts = buckets.map((b) => b.amount);
  return {
    buckets,
    cumulative,
    total: running,
    peak: Math.max(0, ...amounts),
  };
}

/** Map values onto a pixel box with a padded plot rectangle. */
export function plotValues(values: readonly number[], box: ChartBox): PlottedPoint[] {
  const max = Math.max(1, ...values);
  const innerW = Math.max(1, box.w - box.pad.left - box.pad.right);
  const innerH = Math.max(1, box.h - box.pad.top - box.pad.bottom);
  const step = values.length > 1 ? innerW / (values.length - 1) : 0;
  return values.map((value, index) => ({
    x: round(box.pad.left + step * index),
    y: round(box.pad.top + innerH - (value / max) * innerH),
    value,
    index,
  }));
}

/**
 * Area + line path through cumulative points. Adjacent points are joined by a cubic whose control
 * x sits at the midpoint of each pair (the original app's smooth step), so the curve never
 * overshoots horizontally.
 */
export function areaPath(values: readonly number[], box: ChartBox): AreaPath {
  const points = plotValues(values, box);
  const max = Math.max(1, ...values);
  const baseY = box.h - box.pad.bottom;
  if (points.length === 0) return { line: '', area: '', points, max };
  const first = points[0];
  if (!first) return { line: '', area: '', points, max };
  const segments = [`M${first.x} ${first.y}`];
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const cur = points[i];
    if (!prev || !cur) continue;
    const mid = round((prev.x + cur.x) / 2);
    segments.push(`C${mid} ${prev.y} ${mid} ${cur.y} ${cur.x} ${cur.y}`);
  }
  const line = segments.join(' ');
  const last = points[points.length - 1];
  const area = `${line} L${last?.x ?? first.x} ${baseY} L${first.x} ${baseY} Z`;
  return { line, area, points, max };
}

/** Polar → Cartesian (degrees, 0 at 3 o'clock, clockwise in SVG coordinates). */
export function polar(cx: number, cy: number, r: number, angleDeg: number): PolarPoint {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: round(cx + r * Math.cos(rad)), y: round(cy + r * Math.sin(rad)) };
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = polar(cx, cy, r, startDeg);
  const end = polar(cx, cy, r, endDeg);
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M${start.x} ${start.y} A${r} ${r} 0 ${large} 1 ${end.x} ${end.y}`;
}

/** Track + value arc for the audit ring. Ratio is clamped to 0–1. */
export function ringArc(cx: number, cy: number, r: number, ratio: number, startDeg = -90): RingPath {
  const safe = clamp(ratio, 0, 1);
  const endAngle = startDeg + safe * 360;
  return {
    track: arcPath(cx, cy, r, startDeg, startDeg + 359.99),
    value: safe === 0 ? '' : arcPath(cx, cy, r, startDeg, endAngle === startDeg + 360 ? startDeg + 359.99 : endAngle),
    endAngle: round(endAngle),
  };
}

/** Ring of points for a radar at `values` (each 0–100, scaled to `radius`). */
export function radarPoints(
  values: readonly number[],
  cx: number,
  cy: number,
  radius: number,
  startDeg = -90,
): PolarPoint[] {
  const n = values.length;
  if (n === 0) return [];
  return values.map((value, i) => {
    const angle = startDeg + (360 / n) * i;
    return polar(cx, cy, (clamp(value, 0, 100) / 100) * radius, angle);
  });
}

/** Closed polygon path for radar values. */
export function radarPolygon(values: readonly number[], cx: number, cy: number, radius: number): string {
  const pts = radarPoints(values, cx, cy, radius);
  if (pts.length === 0) return '';
  return `${pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ')} Z`;
}

/** Concentric radar grid rings, outermost last. */
export function radarGrid(axes: number, cx: number, cy: number, radius: number, levels = 4): string[] {
  return Array.from({ length: levels }, (_, i) => radarPolygon(Array.from({ length: axes }, () => 100), cx, cy, (radius * (i + 1)) / levels));
}

/** Axis endpoints for radar spokes. */
export function radarSpokes(axes: number, cx: number, cy: number, radius: number): Array<{ from: PolarPoint; to: PolarPoint }> {
  return Array.from({ length: axes }, (_, i) => {
    const angle = -90 + (360 / axes) * i;
    return { from: { x: cx, y: cy }, to: polar(cx, cy, radius, angle) };
  });
}

/**
 * Quest path: nodes spaced evenly, offset on a sine. The join uses the same midpoint cubic as the
 * XP area so the route reads as one continuous road.
 */
export function questLayout(quests: readonly QuestInput[], w: number, h: number): QuestLayout {
  const padX = 18;
  const midY = h / 2;
  const amplitude = h * 0.26;
  const n = quests.length;
  if (n === 0) return { path: '', nodes: [] };
  const step = n > 1 ? (w - padX * 2) / (n - 1) : 0;
  const nodes = quests.map((q, i) => ({
    index: i,
    x: round(padX + step * i),
    y: round(midY + Math.sin(i * 1.15) * amplitude),
    title: q.title,
  }));
  const first = nodes[0];
  if (!first) return { path: '', nodes };
  const segments = [`M${first.x} ${first.y}`];
  for (let i = 1; i < nodes.length; i += 1) {
    const prev = nodes[i - 1];
    const cur = nodes[i];
    if (!prev || !cur) continue;
    const mid = round((prev.x + cur.x) / 2);
    segments.push(`C${mid} ${prev.y} ${mid} ${cur.y} ${cur.x} ${cur.y}`);
  }
  return { path: segments.join(' '), nodes };
}

export interface QuestStatus {
  status: 'cleared' | 'active' | 'sealed';
}

/** Ratio used by the audit ring: share of audits given against all audits. */
export function auditShare(given: number, received: number): number {
  const total = given + received;
  if (total <= 0) return 0;
  return clamp(given / total, 0, 1);
}
