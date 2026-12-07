import { describe, expect, it } from 'vitest';
import { labelBox, layerOrder, layoutDiagram, NARROW, simplify, WIDE, wrapLabel, type DiagramGraph } from './layout';

const tetris: DiagramGraph = {
  nodes: [
    { id: 'cli', label: 'CLI / input file', layer: 'interface' },
    { id: 'parse', label: 'Validation and normalization', layer: 'domain' },
    { id: 'search', label: 'Backtracking search', layer: 'domain' },
    { id: 'board', label: 'Square board / stdout', layer: 'output' },
  ],
  edges: [
    { from: 'cli', to: 'parse', label: 'LF-separated 4×4 blocks' },
    { from: 'parse', to: 'search', label: 'fixed offsets and labels' },
    { from: 'search', to: 'board', label: 'first feasible square' },
  ],
};

const wide: DiagramGraph = {
  nodes: [
    { id: 'web', label: 'Next.js client', layer: 'client' },
    { id: 'three', label: '3D space view', layer: 'client' },
    { id: 'api', label: 'Go HTTP API', layer: 'server' },
    { id: 'ws', label: 'WebSocket hub', layer: 'server' },
    { id: 'auth', label: 'Sessions', layer: 'server' },
    { id: 'db', label: 'SQLite', layer: 'data' },
  ],
  edges: [
    { from: 'web', to: 'api' },
    { from: 'web', to: 'ws', label: 'events' },
    { from: 'api', to: 'db' },
    { from: 'ws', to: 'db' },
    { from: 'web', to: 'db', label: 'skip' },
    { from: 'db', to: 'three', label: 'upward skip' },
    { from: 'api', to: 'auth' },
  ],
};

function overlaps(a: { x: number; y: number; w: number; h: number }, b: typeof a) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

for (const [name, opts] of [
  ['wide', WIDE],
  ['narrow', NARROW],
] as const) {
  describe(`layoutDiagram (${name})`, () => {
    for (const graph of [tetris, wide]) {
      const layout = layoutDiagram(graph, opts);

      it('places every node once, inside the canvas, without overlaps', () => {
        expect(layout.nodes).toHaveLength(graph.nodes.length);
        for (const n of layout.nodes) {
          expect(n.x).toBeGreaterThanOrEqual(0);
          expect(n.y).toBeGreaterThanOrEqual(0);
          expect(n.x + n.w).toBeLessThanOrEqual(layout.width);
          expect(n.y + n.h).toBeLessThanOrEqual(layout.height);
        }
        for (let i = 0; i < layout.nodes.length; i++)
          for (let j = i + 1; j < layout.nodes.length; j++)
            expect(overlaps(layout.nodes[i]!, layout.nodes[j]!)).toBe(false);
      });

      it('routes edges orthogonally from source boundary to target boundary', () => {
        layout.edges.forEach((e) => {
          const a = layout.nodes.find((n) => n.id === e.from)!;
          const b = layout.nodes.find((n) => n.id === e.to)!;
          for (let i = 1; i < e.points.length; i++) {
            const p = e.points[i - 1]!;
            const q = e.points[i]!;
            expect(p.x === q.x || p.y === q.y).toBe(true);
          }
          const first = e.points[0]!;
          const last = e.points.at(-1)!;
          expect([a.y, a.y + a.h]).toContain(first.y);
          expect(first.x).toBeGreaterThan(a.x);
          expect(first.x).toBeLessThan(a.x + a.w);
          expect([b.y, b.y + b.h]).toContain(last.y);
          expect(last.x).toBeGreaterThan(b.x);
          expect(last.x).toBeLessThan(b.x + b.w);
          expect(e.d.startsWith('M')).toBe(true);
        });
      });

      it('keeps horizontal edge segments out of node boxes', () => {
        for (const e of layout.edges) {
          for (let i = 1; i < e.points.length; i++) {
            const p = e.points[i - 1]!;
            const q = e.points[i]!;
            if (p.y !== q.y) continue;
            const seg = { x: Math.min(p.x, q.x), y: p.y - 0.5, w: Math.abs(q.x - p.x), h: 1 };
            for (const n of layout.nodes) expect(overlaps(seg, n)).toBe(false);
          }
        }
      });

      it('places edge labels without overlapping each other or nodes', () => {
        const boxes = layout.edges.filter((e) => e.label && e.labelAt).map((e) => labelBox(e.label!, e.labelAt!));
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) expect(overlaps(boxes[i]!, boxes[j]!)).toBe(false);
          for (const n of layout.nodes) expect(overlaps(boxes[i]!, n)).toBe(false);
        }
      });

      it('stacks bands top to bottom in layer order', () => {
        const order = layerOrder(graph);
        expect(layout.bands.map((b) => b.id)).toEqual(order);
        for (let i = 1; i < layout.bands.length; i++) {
          const prev = layout.bands[i - 1]!;
          expect(layout.bands[i]!.y).toBeGreaterThan(prev.y + prev.h);
        }
      });
    }
  });
}

describe('narrow layout wraps wide bands into rows', () => {
  it('uses at most 2 columns', () => {
    const layout = layoutDiagram(wide, NARROW);
    const server = layout.nodes.filter((n) => n.layer === 'server');
    expect(new Set(server.map((n) => n.row)).size).toBe(2);
    expect(layout.width).toBeLessThan(400);
  });
});

describe('validation', () => {
  it('throws on unknown edge endpoints and duplicate ids', () => {
    expect(() => layoutDiagram({ nodes: [{ id: 'a', label: 'A', layer: 'x' }], edges: [{ from: 'a', to: 'b' }] })).toThrow(/unknown/);
    expect(() =>
      layoutDiagram({
        nodes: [
          { id: 'a', label: 'A', layer: 'x' },
          { id: 'a', label: 'B', layer: 'x' },
        ],
        edges: [],
      }),
    ).toThrow(/duplicate/);
  });
  it('honours an explicit layer order', () => {
    expect(layerOrder({ ...tetris, layers: ['output', 'domain'] })).toEqual(['output', 'domain', 'interface']);
  });
});

describe('wrapLabel', () => {
  it('wraps by words', () => {
    expect(wrapLabel('Validation and normalization', 18)).toEqual(['Validation and', 'normalization']);
  });
  it('truncates with ellipsis past max lines', () => {
    const lines = wrapLabel('one two three four five six seven', 8, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1]!.endsWith('…')).toBe(true);
  });
  it('hard-breaks long words', () => {
    expect(wrapLabel('abcdefghij', 4, 3)).toEqual(['abcd', 'efgh', 'ij']);
  });
});

describe('simplify', () => {
  it('drops duplicates and collinear points', () => {
    expect(
      simplify([
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 5 },
        { x: 0, y: 10 },
        { x: 4, y: 10 },
      ]),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 10 },
      { x: 4, y: 10 },
    ]);
  });
});
