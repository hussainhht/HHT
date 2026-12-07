/**
 * Server-rendered SVG strings for the XP chronicle. The same function runs at build time (no-JS
 * fallback) and in the browser when the range changes or the panel resizes, so both paths draw
 * identical geometry.
 */
import { areaPath, type ChartBox } from './charts';

export interface XpChartSvg {
  viewBox: string;
  width: number;
  height: number;
  grid: string;
  area: string;
  line: string;
  points: string;
  xaxis: string;
  ymax: string;
}

const PAD = { top: 26, right: 18, bottom: 36, left: 52 } as const;

function labelIndices(count: number, width: number): number[] {
  if (count <= 1) return [0];
  const cap = width < 430 ? 3 : width < 660 ? 5 : 6;
  const take = Math.min(cap, count);
  if (take === count) return Array.from({ length: count }, (_, i) => i);
  return Array.from({ length: take }, (_, i) => Math.round((i * (count - 1)) / (take - 1)));
}

export function xpChartSvg(
  values: readonly number[],
  labels: readonly string[],
  width: number,
  height = 280,
): XpChartSvg {
  const w = Math.max(240, Math.round(width));
  const box: ChartBox = { w, h: height, pad: { ...PAD } };
  const area = areaPath(values, box);
  const innerH = height - PAD.top - PAD.bottom;

  const grid = Array.from({ length: 4 }, (_, i) => {
    const y = Math.round((PAD.top + (innerH * i) / 3) * 100) / 100;
    return `<line class="gh-gridline" x1="${PAD.left}" y1="${y}" x2="${w - PAD.right}" y2="${y}" />`;
  }).join('');

  const points = area.points
    .map((p, i) => {
      const last = i === area.points.length - 1;
      return last
        ? `<circle class="gh-dot gh-dot--last" cx="${p.x}" cy="${p.y}" r="5" /><circle class="gh-dot-halo" cx="${p.x}" cy="${p.y}" r="10" />`
        : `<circle class="gh-dot" cx="${p.x}" cy="${p.y}" r="2.6" />`;
    })
    .join('');

  const indices = labelIndices(area.points.length, w);
  const xaxis = indices
    .map((i) => {
      const p = area.points[i];
      const label = labels[i] ?? '';
      return p ? `<text class="gh-axis" x="${p.x}" y="${height - 12}" text-anchor="middle">${label}</text>` : '';
    })
    .join('');

  const ymaxValue = Math.max(1, ...values);
  const ymax = `<text class="gh-axis gh-axis--ymax" x="${PAD.left - 10}" y="${PAD.top + 4}" text-anchor="end">${ymaxValue.toLocaleString('en-GB')}</text><text class="gh-axis gh-axis--unit" x="${PAD.left - 10}" y="${PAD.top + 20}" text-anchor="end">XP</text>`;

  return {
    viewBox: `0 0 ${w} ${height}`,
    width: w,
    height,
    grid,
    area: area.area,
    line: area.line,
    points,
    xaxis,
    ymax,
  };
}
