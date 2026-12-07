/**
 * Layered orthogonal layout for ArchitectureDiagram (pure — runs at build time).
 *
 * Graph shape matches the vault's ```architectureGraph blocks:
 *   { nodes: [{ id, label, layer, detail? }], edges: [{ from, to, label? }] }
 *
 * Layers become horizontal bands (top → bottom, in first-appearance order unless `layers`
 * is given). Nodes inside a band are centred on a column grid and wrap into extra rows when a
 * band has more nodes than `cols`. Edges are routed orthogonally through the channels between
 * rows; edges that skip rows travel along an outer "bus" lane so they never cross a node.
 */

export interface DiagramNode {
  id: string;
  label: string;
  layer: string;
  detail?: string | undefined;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string | undefined;
}

export interface DiagramGraph {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  layers?: string[] | undefined;
}

export interface LayoutOptions {
  cols: number;
  nodeW: number;
  nodeH: number;
  gapX: number;
  rowGap: number;
  bandGap: number;
  bandLabelH: number;
  bandPadBottom: number;
  padX: number;
  padY: number;
  portSpacing: number;
  laneSpacing: number;
}

export const WIDE: LayoutOptions = {
  cols: 4,
  nodeW: 196,
  nodeH: 68,
  gapX: 40,
  rowGap: 44,
  bandGap: 64,
  bandLabelH: 34,
  bandPadBottom: 18,
  padX: 56,
  padY: 40,
  portSpacing: 14,
  laneSpacing: 10,
};

export const NARROW: LayoutOptions = {
  cols: 2,
  nodeW: 148,
  nodeH: 64,
  gapX: 22,
  rowGap: 44,
  bandGap: 56,
  bandLabelH: 30,
  bandPadBottom: 14,
  padX: 30,
  padY: 32,
  portSpacing: 12,
  laneSpacing: 8,
};

export interface Point {
  x: number;
  y: number;
}

export interface PlacedNode extends DiagramNode {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  band: number;
  row: number;
}

export interface PlacedBand {
  id: string;
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoutedEdge extends DiagramEdge {
  points: Point[];
  d: string;
  labelAt?: Point & { anchor: 'middle' | 'start' };
}

export interface DiagramLayout {
  width: number;
  height: number;
  bands: PlacedBand[];
  nodes: PlacedNode[];
  edges: RoutedEdge[];
}

interface RowInfo {
  top: number;
  bottom: number;
  band: number;
}

export function layerOrder(graph: DiagramGraph): string[] {
  const seen: string[] = [];
  for (const l of graph.layers ?? []) if (!seen.includes(l)) seen.push(l);
  for (const n of graph.nodes) if (!seen.includes(n.layer)) seen.push(n.layer);
  return seen;
}

export function validateGraph(graph: DiagramGraph): void {
  const ids = new Set<string>();
  for (const n of graph.nodes) {
    if (ids.has(n.id)) throw new Error(`ArchitectureDiagram: duplicate node id "${n.id}"`);
    ids.add(n.id);
  }
  for (const e of graph.edges) {
    if (!ids.has(e.from)) throw new Error(`ArchitectureDiagram: edge from unknown node "${e.from}"`);
    if (!ids.has(e.to)) throw new Error(`ArchitectureDiagram: edge to unknown node "${e.to}"`);
  }
}

/** Greedy word wrap by character budget; hard-breaks overlong words. Max `maxLines` (last gets "…"). */
export function wrapLabel(label: string, maxChars: number, maxLines = 2): string[] {
  const words = label.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (let w of words) {
    while (w.length > maxChars) {
      if (cur) {
        lines.push(cur);
        cur = '';
      }
      lines.push(w.slice(0, maxChars));
      w = w.slice(maxChars);
    }
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const last = kept[maxLines - 1] ?? '';
    kept[maxLines - 1] = `${last.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
    return kept;
  }
  return lines;
}

/** Removes duplicate and collinear interior points. */
export function simplify(points: Point[]): Point[] {
  const dedup = points.filter((p, i) => i === 0 || p.x !== points[i - 1]!.x || p.y !== points[i - 1]!.y);
  const out: Point[] = [];
  for (const p of dedup) {
    const a = out[out.length - 2];
    const b = out[out.length - 1];
    if (a && b && ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y))) out[out.length - 1] = p;
    else out.push(p);
  }
  return out;
}

export function toPath(points: Point[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${round(p.x)} ${round(p.y)}`).join(' ');
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

function spread(i: number, n: number, step: number, limit: number): number {
  const v = (i - (n - 1) / 2) * step;
  return Math.max(-limit, Math.min(limit, v));
}

export function layoutDiagram(graph: DiagramGraph, opts: LayoutOptions = WIDE): DiagramLayout {
  validateGraph(graph);
  const layers = layerOrder(graph);
  const byLayer = layers.map((l) => graph.nodes.filter((n) => n.layer === l));
  const maxInBand = Math.max(1, ...byLayer.map((b) => b.length));
  const gridCols = Math.max(1, Math.min(opts.cols, maxInBand));
  const innerW = gridCols * opts.nodeW + (gridCols - 1) * opts.gapX;
  const width = opts.padX * 2 + innerW;

  const nodes: PlacedNode[] = [];
  const bands: PlacedBand[] = [];
  const rows: RowInfo[] = [];
  let cursor = opts.padY;
  let index = 0;

  byLayer.forEach((members, b) => {
    const bandTop = cursor;
    const rowCount = Math.max(1, Math.ceil(members.length / gridCols));
    let rowTop = bandTop + opts.bandLabelH;
    for (let r = 0; r < rowCount; r++) {
      const rowNodes = members.slice(r * gridCols, (r + 1) * gridCols);
      const offset = (gridCols - rowNodes.length) / 2;
      const rowIndex = rows.length;
      rowNodes.forEach((n, c) => {
        const x = opts.padX + (offset + c) * (opts.nodeW + opts.gapX);
        nodes.push({
          ...n,
          index: index++,
          x,
          y: rowTop,
          w: opts.nodeW,
          h: opts.nodeH,
          cx: x + opts.nodeW / 2,
          cy: rowTop + opts.nodeH / 2,
          band: b,
          row: rowIndex,
        });
      });
      const lastInBand = r === rowCount - 1;
      rows.push({ top: rowTop, bottom: rowTop + opts.nodeH, band: b });
      rowTop += opts.nodeH + (lastInBand ? 0 : opts.rowGap);
    }
    const bandH = rowTop - bandTop + opts.bandPadBottom;
    bands.push({ id: layers[b]!, index: b, x: opts.padX / 2, y: bandTop, w: width - opts.padX, h: bandH });
    cursor = bandTop + bandH + opts.bandGap;
  });

  const height = cursor - opts.bandGap + opts.padY;

  // Channel y for the gap below/above a row. Between bands the channel sits in the band gap
  // (outside the band rectangles, clear of band labels).
  const channelBelow = (row: number): number => {
    const r = rows[row]!;
    const next = rows[row + 1];
    if (!next) return r.bottom + opts.bandPadBottom + (height - r.bottom - opts.bandPadBottom) / 2;
    if (next.band === r.band) return r.bottom + opts.rowGap / 2;
    return r.bottom + opts.bandPadBottom + opts.bandGap / 2;
  };
  const channelAbove = (row: number): number => (row === 0 ? opts.padY / 2 : channelBelow(row - 1));
  /** Half-height of the usable lane space in the channel below `row`. */
  const channelHalf = (row: number): number => {
    const r = rows[row];
    const next = rows[row + 1];
    if (!r || !next) return opts.padY / 2 - 6;
    return (next.band === r.band ? opts.rowGap : opts.bandGap) / 2 - 6;
  };

  const byId = new Map(nodes.map((n) => [n.id, n]));

  // Port allocation per node side, ordered by the x of the other endpoint (fewer crossings).
  type Side = 'top' | 'bottom';
  const ports = new Map<string, { edge: number; otherX: number }[]>();
  const sides = graph.edges.map((e) => {
    const a = byId.get(e.from)!;
    const b = byId.get(e.to)!;
    const fromSide: Side = b.row < a.row ? 'top' : 'bottom';
    const toSide: Side = b.row > a.row ? 'top' : 'bottom';
    return { a, b, fromSide, toSide };
  });
  sides.forEach(({ a, b, fromSide, toSide }, i) => {
    const k1 = `${a.id}:${fromSide}`;
    const k2 = `${b.id}:${toSide}`;
    ports.set(k1, [...(ports.get(k1) ?? []), { edge: i, otherX: b.cx }]);
    ports.set(k2, [...(ports.get(k2) ?? []), { edge: i, otherX: a.cx }]);
  });
  const portX = (node: PlacedNode, side: Side, edge: number): number => {
    const list = [...(ports.get(`${node.id}:${side}`) ?? [])].sort((p, q) => p.otherX - q.otherX || p.edge - q.edge);
    const i = list.findIndex((p) => p.edge === edge);
    return node.cx + spread(i, list.length, opts.portSpacing, node.w / 2 - 10);
  };

  // Lane allocation per horizontal channel and per side bus.
  const laneUse = new Map<string, number>();
  const laneCount = new Map<string, number>();
  const plan = sides.map(({ a, b }) => {
    const channels: string[] = [];
    if (b.row > a.row) {
      channels.push(`c${a.row}`);
      if (b.row > a.row + 1) channels.push(`c${b.row - 1}`);
    } else if (b.row < a.row) {
      channels.push(`c${a.row - 1}`);
      if (b.row < a.row - 1) channels.push(`c${b.row}`);
    } else {
      channels.push(`c${a.row}`);
    }
    return channels;
  });
  plan.flat().forEach((c) => laneCount.set(c, (laneCount.get(c) ?? 0) + 1));
  const takeLane = (key: string, half: number): number => {
    const i = laneUse.get(key) ?? 0;
    laneUse.set(key, i + 1);
    return spread(i, laneCount.get(key) ?? 1, opts.laneSpacing, Math.max(0, half));
  };
  const busUse = { left: 0, right: 0 };

  const edges: RoutedEdge[] = sides.map(({ a, b, fromSide, toSide }, i) => {
    const e = graph.edges[i]!;
    const sx = portX(a, fromSide, i);
    const tx = portX(b, toSide, i);
    let pts: Point[];
    if (b.row > a.row) {
      const y1 = channelBelow(a.row) + takeLane(`c${a.row}`, channelHalf(a.row));
      if (b.row === a.row + 1) {
        pts = [
          { x: sx, y: a.y + a.h },
          { x: sx, y: y1 },
          { x: tx, y: y1 },
          { x: tx, y: b.y },
        ];
      } else {
        const side = (sx + tx) / 2 < width / 2 ? 'left' : 'right';
        const busX = side === 'left' ? opts.padX / 2 - 8 - busUse.left++ * 6 : width - opts.padX / 2 + 8 + busUse.right++ * 6;
        const y2 = channelAbove(b.row) + takeLane(`c${b.row - 1}`, channelHalf(b.row - 1));
        pts = [
          { x: sx, y: a.y + a.h },
          { x: sx, y: y1 },
          { x: busX, y: y1 },
          { x: busX, y: y2 },
          { x: tx, y: y2 },
          { x: tx, y: b.y },
        ];
      }
    } else if (b.row < a.row) {
      const y1 = channelAbove(a.row) + takeLane(`c${a.row - 1}`, channelHalf(a.row - 1));
      if (b.row === a.row - 1) {
        pts = [
          { x: sx, y: a.y },
          { x: sx, y: y1 },
          { x: tx, y: y1 },
          { x: tx, y: b.y + b.h },
        ];
      } else {
        const side = (sx + tx) / 2 < width / 2 ? 'left' : 'right';
        const busX = side === 'left' ? opts.padX / 2 - 8 - busUse.left++ * 6 : width - opts.padX / 2 + 8 + busUse.right++ * 6;
        const y2 = channelBelow(b.row) + takeLane(`c${b.row}`, channelHalf(b.row));
        pts = [
          { x: sx, y: a.y },
          { x: sx, y: y1 },
          { x: busX, y: y1 },
          { x: busX, y: y2 },
          { x: tx, y: y2 },
          { x: tx, y: b.y + b.h },
        ];
      }
    } else {
      const y1 = channelBelow(a.row) + takeLane(`c${a.row}`, channelHalf(a.row));
      pts = [
        { x: sx, y: a.y + a.h },
        { x: sx, y: y1 },
        { x: tx, y: y1 },
        { x: tx, y: b.y + b.h },
      ];
    }
    const points = simplify(pts);
    return { ...e, points, d: toPath(points) } as RoutedEdge;
  });

  placeLabels(edges, nodes);
  return { width, height, bands, nodes, edges };
}

/** Approximate rendered box of an edge label (mono 10.5px). */
export function labelBox(text: string, at: Point & { anchor: 'middle' | 'start' }): Box {
  const w = text.length * 6.3 + 12;
  const x = at.anchor === 'middle' ? at.x - w / 2 : at.x;
  return { x, y: at.y - 9, w, h: 18 };
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Candidate label anchors along an edge: segment midpoints, longest first. */
export function labelCandidates(points: Point[]): (Point & { anchor: 'middle' | 'start' })[] {
  const segs: { len: number; p: Point & { anchor: 'middle' | 'start' } }[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    if (a.y === b.y) segs.push({ len: Math.abs(b.x - a.x), p: { x: (a.x + b.x) / 2, y: a.y, anchor: 'middle' } });
    else segs.push({ len: Math.abs(b.y - a.y) * 0.8, p: { x: a.x + 8, y: (a.y + b.y) / 2, anchor: 'start' } });
  }
  return segs.sort((x, y) => y.len - x.len).map((s) => s.p);
}

/** Greedy placement: first candidate that collides with no node and no earlier label. */
function placeLabels(edges: RoutedEdge[], nodes: PlacedNode[]): void {
  const placed: Box[] = [];
  for (const e of edges) {
    if (!e.label) continue;
    const cands = labelCandidates(e.points);
    const free = cands.find((c) => {
      const box = labelBox(e.label!, c);
      return !placed.some((p) => hit(p, box)) && !nodes.some((n) => hit(n, box));
    });
    const at = free ?? labelPosition(e.points);
    e.labelAt = at;
    placed.push(labelBox(e.label, at));
  }
}

/** Midpoint of the longest horizontal segment, else beside the longest vertical one. */
export function labelPosition(points: Point[]): Point & { anchor: 'middle' | 'start' } {
  let best: { len: number; p: Point & { anchor: 'middle' | 'start' } } | null = null;
  let bestV: { len: number; p: Point & { anchor: 'middle' | 'start' } } | null = null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    if (a.y === b.y) {
      const len = Math.abs(b.x - a.x);
      if (!best || len > best.len) best = { len, p: { x: (a.x + b.x) / 2, y: a.y, anchor: 'middle' } };
    } else {
      const len = Math.abs(b.y - a.y);
      if (!bestV || len > bestV.len) bestV = { len, p: { x: a.x + 8, y: (a.y + b.y) / 2, anchor: 'start' } };
    }
  }
  if (best && best.len >= 60) return best.p;
  return (bestV ?? best)!.p;
}
