/**
 * Lem-in 3D world data: palette, fixture presets and the architecture graph.
 *
 * Colours come from the live playground (`origin/livedemo:web/src/styles.css`,
 * research §9). Presets are the upstream map fixtures, imported read-only so
 * the simulator and the golden tests share one copy of the input text.
 */
import type { WorldTheme } from '@/lib/world';
import type { DiagramGraph } from '@/lib/diagram/layout';
import example00 from '@/lib/algorithms/lemin/fixtures/example00.json';
import example02 from '@/lib/algorithms/lemin/fixtures/example02.json';
import example03 from '@/lib/algorithms/lemin/fixtures/example03.json';
import example04 from '@/lib/algorithms/lemin/fixtures/example04.json';
import example05 from '@/lib/algorithms/lemin/fixtures/example05.json';

/**
 * Colony night. The content entry also names Manrope and IBM Plex Mono, but
 * those packages are not loaded on this site, so the world keeps the brand
 * display face and JetBrains Mono instead of falling back to a serif.
 */
export const LM_THEME: WorldTheme = {
  bg: '#080F19',
  surface: '#0E1824',
  fg: '#C8D4DF',
  muted: '#7E92A5',
  accent: '#6BDFC3',
  accent2: '#E9B666',
  line: '#21303E',
};

export const LM_PALETTE = {
  bg: '#080F19',
  surface: '#0E1824',
  panel: '#101C28',
  line: '#21303E',
  lineSoft: '#1A2836',
  fg: '#C8D4DF',
  muted: '#7E92A5',
  accent: '#6BDFC3',
  accent2: '#E9B666',
  start: '#6BDFC3',
  end: '#E9B666',
  tunnel: '#2A3B4C',
  antIdle: '#7E92A5',
} as const;

/** Six route tints of the live demo, in order. */
export const LM_ROUTE_HUES = [
  '#62DEC2',
  '#E9B666',
  '#AA98F0',
  '#74B9F4',
  '#EF8FAB',
  '#B4D77D',
] as const;

export function routeHue(index: number): string {
  const hue = LM_ROUTE_HUES[index % LM_ROUTE_HUES.length];
  return hue ?? LM_ROUTE_HUES[0];
}

/** Caps for the interactive solver, mirroring the browser build's search caps. */
export const LM_SEARCH_BUDGET = {
  maxPaths: 8_000,
  maxExpansions: 120_000,
} as const;

/** Above this many ants the stage draws a capped swarm; readouts stay exact. */
export const LM_MAX_RENDERED_ANTS = 120;

export interface LeminPreset {
  readonly id: string;
  readonly label: string;
  readonly file: string;
  readonly note: string;
  readonly map: string;
  readonly ants: number;
  readonly turns: number;
}

/**
 * Five readable upstream maps. `turns` is the canonical output length of the
 * Go binary (see `.project-memory/HANDOFFS/OC3.md`), not a computed guess.
 */
export const LM_PRESETS: readonly LeminPreset[] = [
  {
    id: 'example00',
    label: 'example00 · single corridor',
    file: example00.file,
    note: '4 ants · one route · 3 rooms',
    map: example00.map,
    ants: example00.antCount,
    turns: example00.turns,
  },
  {
    id: 'example02',
    label: 'example02 · shortcut',
    file: example02.file,
    note: '20 ants · direct tunnel + detour',
    map: example02.map,
    ants: example02.antCount,
    turns: example02.turns,
  },
  {
    id: 'example03',
    label: 'example03 · crossing',
    file: example03.file,
    note: '4 ants · six rooms, one route',
    map: example03.map,
    ants: example03.antCount,
    turns: example03.turns,
  },
  {
    id: 'example04',
    label: 'example04 · mesh',
    file: example04.file,
    note: '9 ants · two disjoint routes',
    map: example04.map,
    ants: example04.antCount,
    turns: example04.turns,
  },
  {
    id: 'example05',
    label: 'example05 · grid',
    file: example05.file,
    note: '9 ants · 27 rooms, three routes',
    map: example05.map,
    ants: example05.antCount,
    turns: example05.turns,
  },
];

export const LM_DEFAULT_PRESET = LM_PRESETS[4] ?? LM_PRESETS[0]!;

/** Architecture of the project, from RESEARCH/projects/lem-in-3d.md §3. */
export const LM_ARCHITECTURE_GRAPH: DiagramGraph = {
  nodes: [
    {
      id: 'parser',
      label: 'Map parser & validator',
      layer: 'protocol',
      detail: 'Reads the ant count, ##start / ##end rooms, coordinates and tunnels, rejecting duplicates and self-loops.',
    },
    {
      id: 'solver',
      label: 'BFS + disjoint sets + turn sim',
      layer: 'domain',
      detail: 'Enumerates simple paths, searches room-disjoint subsets by estimated rounds, then distributes ants greedily.',
    },
    {
      id: 'verifier',
      label: 'Rule verifier & tracks',
      layer: 'domain',
      detail: 'Replays every turn against the tunnel, room and ant rules and records a track per ant.',
    },
    {
      id: 'cli',
      label: 'Native CLI & raylib-go 3D',
      layer: 'presentation',
      detail: 'Prints the L<n>-<room> turns and draws the colony in a native raylib window with play and step controls.',
    },
    {
      id: 'wasm',
      label: 'Go WASM bridge (lemInSolve)',
      layer: 'wire',
      detail: 'Exposes the solver to JavaScript as JSON, guarded by input caps and a reachability check before solving.',
    },
    {
      id: 'worker',
      label: 'Web Worker + timeout cancel',
      layer: 'runtime',
      detail: 'Runs the wasm module off the main thread and terminates it on a timeout or user cancel.',
    },
    {
      id: 'r3f',
      label: 'React Three Fiber colony UI',
      layer: 'presentation',
      detail: 'Plays the turns as ants moving in 3D, with an SVG and text fallback if WebGL is unavailable.',
    },
  ],
  edges: [
    { from: 'parser', to: 'solver', label: 'Antsfarm graph' },
    { from: 'solver', to: 'verifier', label: 'Result.Paths & Turns' },
    { from: 'verifier', to: 'cli', label: 'CLI stdout / 3D replay' },
    { from: 'solver', to: 'wasm', label: 'SolveText JSON' },
    { from: 'wasm', to: 'worker', label: 'wasm_exec.js + solver.wasm' },
    { from: 'worker', to: 'r3f', label: 'BrowserResult payload' },
  ],
};

/** Palette swatch row for the overview section. */
export const LM_SWATCHES = [
  { label: 'BG', hex: LM_PALETTE.bg },
  { label: 'PANEL', hex: LM_PALETTE.panel },
  { label: 'TUNNEL', hex: LM_PALETTE.tunnel },
  { label: 'MINT', hex: LM_PALETTE.accent },
  { label: 'GOLD', hex: LM_PALETTE.accent2 },
  ...LM_ROUTE_HUES.slice(2).map((hex, index) => ({ label: `P${index + 3}`, hex })),
] as const;
