import { describe, expect, it } from 'vitest';
import {
  areaPath,
  auditShare,
  buildXpSeries,
  monthlyBuckets,
  polar,
  questLayout,
  radarGrid,
  radarPoints,
  radarPolygon,
  ringArc,
  shiftMonth,
  type ChartBox,
  type XpRecord,
} from './charts';

const box: ChartBox = { w: 600, h: 260, pad: { top: 16, right: 12, bottom: 28, left: 44 } };

const fixture: XpRecord[] = [
  { amount: 12_000, path: '/bahrain/bh-module/harbor-index', createdAt: '2026-01-08T09:00:00Z' },
  { amount: 8_000, path: '/bahrain/bh-module/harbor-index', createdAt: '2026-01-12T09:00:00Z' },
  { amount: 28_000, path: '/bahrain/bh-module/signal-lab', createdAt: '2026-03-03T09:00:00Z' },
];

describe('month buckets', () => {
  it('walks back across a year boundary', () => {
    expect(shiftMonth(2026, 2, 3)).toEqual({ year: 2025, month: 11 });
    expect(shiftMonth(2026, 12, 11)).toEqual({ year: 2026, month: 1 });
  });

  it('fills empty months with zero and keeps chronology', () => {
    const buckets = monthlyBuckets(fixture, 3, { year: 2026, month: 3 });
    expect(buckets.map((b) => b.key)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(buckets.map((b) => b.amount)).toEqual([20_000, 0, 28_000]);
  });

  it('reports the cumulative series, total and peak month', () => {
    const series = buildXpSeries(fixture, 3, { year: 2026, month: 3 });
    expect(series.cumulative).toEqual([20_000, 20_000, 48_000]);
    expect(series.total).toBe(48_000);
    expect(series.peak).toBe(28_000);
  });

  it('collapses entries outside the range', () => {
    const series = buildXpSeries(fixture, 2, { year: 2026, month: 3 });
    expect(series.total).toBe(28_000);
    expect(series.cumulative[0]).toBe(0);
  });
});

describe('area path', () => {
  it('starts at the first point, curves through the rest and closes to the baseline', () => {
    const series = buildXpSeries(fixture, 3, { year: 2026, month: 3 });
    const area = areaPath(series.cumulative, box);
    expect(area.line.startsWith('M44 ')).toBe(true);
    expect(area.line.match(/C/g)?.length).toBe(2);
    expect(area.area.endsWith('Z')).toBe(true);
    expect(area.points).toHaveLength(3);
    expect(area.max).toBe(48_000);
  });

  it('keeps x monotonic and within the padded plot rectangle', () => {
    const area = areaPath([0, 4, 8, 12], box);
    const xs = area.points.map((p) => p.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(xs[0]).toBe(44);
    expect(xs[xs.length - 1]).toBe(588);
    const ys = area.points.map((p) => p.y);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(16);
    expect(Math.max(...ys)).toBeLessThanOrEqual(232);
  });

  it('handles an empty series without emitting NaN', () => {
    const area = areaPath([], box);
    expect(area.line).toBe('');
    expect(area.area).toBe('');
    expect(area.points).toEqual([]);
  });
});

describe('audit ring', () => {
  it('clamps the ratio and reports the end angle', () => {
    expect(ringArc(100, 100, 80, 0.6).endAngle).toBe(126);
    expect(ringArc(100, 100, 80, 2).endAngle).toBe(270);
    expect(ringArc(100, 100, 80, -1).endAngle).toBe(-90);
  });

  it('renders no value arc for an empty ring but keeps the track', () => {
    const ring = ringArc(100, 100, 80, 0);
    expect(ring.track.startsWith('M')).toBe(true);
    expect(ring.value).toBe('');
  });

  it('uses the share of audits given for the fill', () => {
    expect(auditShare(180_000, 120_000)).toBeCloseTo(0.6, 5);
    expect(auditShare(0, 0)).toBe(0);
    expect(auditShare(-4, 10)).toBe(0);
  });
});

describe('radar', () => {
  it('places the first axis at twelve o’clock and the last before wrap', () => {
    const pts = radarPoints([100, 100, 100, 100], 0, 0, 100);
    expect(pts[0]).toEqual({ x: 0, y: -100 });
    expect(pts[1]?.x).toBe(100);
    expect(pts[1]?.y).toBe(0);
  });

  it('puts a zero value at the centre and clamps above 100', () => {
    const pts = radarPoints([0, 250], 50, 50, 40);
    expect(pts[0]).toEqual({ x: 50, y: 50 });
    expect(pts[1]?.x).toBeCloseTo(50, 5);
    expect(pts[1]?.y).toBeCloseTo(90, 5);
  });

  it('builds closed polygons and one grid ring per level', () => {
    expect(radarPolygon([50, 60, 70], 100, 100, 80).endsWith('Z')).toBe(true);
    const grid = radarGrid(5, 100, 100, 80, 4);
    expect(grid).toHaveLength(4);
    expect(grid.every((d) => d.endsWith('Z'))).toBe(true);
  });

  it('maps polar angles clockwise', () => {
    expect(polar(0, 0, 10, 90)).toEqual({ x: 0, y: 10 });
  });
});

describe('quest road', () => {
  const quests = [{ title: 'A' }, { title: 'B' }, { title: 'C' }, { title: 'D' }];

  it('spaces nodes left to right and joins them with cubics', () => {
    const layout = questLayout(quests, 600, 160);
    expect(layout.nodes.map((n) => n.title)).toEqual(['A', 'B', 'C', 'D']);
    expect(layout.nodes.map((n) => n.x)).toEqual([18, 206, 394, 582]);
    expect(layout.path.match(/C/g)?.length).toBe(3);
  });

  it('offsets nodes on a sine and keeps them inside the frame', () => {
    const layout = questLayout(quests, 600, 160);
    expect(layout.nodes[1]?.y).not.toBe(layout.nodes[0]?.y);
    expect(layout.nodes.every((n) => n.y > 0 && n.y < 160)).toBe(true);
  });

  it('returns an empty layout for no quests', () => {
    expect(questLayout([], 600, 160)).toEqual({ path: '', nodes: [] });
  });
});
