import type { DiagramGraph } from '@/lib/diagram/layout';

/** SDL2 visualiser colour tokens from src/visualizer/colors.rs:5-17 */
export const GD_PALETTE = {
  bg: '#0D121C',
  panel: '#161D2A',
  empty: '#1E2737',
  grid: '#2F3C4F',
  text: '#E3EBF6',
  muted: '#8D9DB4',
  p1: '#40A0EE',
  p2: '#EB6783',
  piece: '#AA8BEF',
  selected: '#F5BF53',
  overlap: '#FFEBB4',
  fresh: '#65E3B7',
  valid: '#698499',
} as const;

/** Architecture graph from .project-memory/RESEARCH/projects/grid-dominion.md §3 */
export const GD_ARCHITECTURE_GRAPH: DiagramGraph = {
  nodes: [
    {
      id: 'engine',
      label: 'Filler engine',
      layer: 'external',
      detail: 'External arena binary sending turn state on stdin and reading column-row moves on stdout.',
    },
    {
      id: 'parse',
      label: 'Rust turn parser',
      layer: 'protocol',
      detail: 'Reads $$$ exec pN, Anfield W H:, column header, numbered rows, and Piece W H: per turn.',
    },
    {
      id: 'legal',
      label: 'Legal origins',
      layer: 'domain',
      detail: 'Row-major scan verifying occupied cells stay in bounds, 0 enemy overlaps, and 1 own overlap.',
    },
    {
      id: 'score',
      label: 'Territory BFS and ranking',
      layer: 'domain',
      detail: 'Manhattan enemy transform + shared multi-source BFS; ranks by lead desc, distance asc, order.',
    },
    {
      id: 'record',
      label: 'Python proxy and match.json',
      layer: 'data',
      detail: 'Records engine turns and the bot’s raw stdout separately from recomputed analysis.',
    },
    {
      id: 'viewer',
      label: 'SDL2 replay and analysis',
      layer: 'presentation',
      detail: 'Desktop replay and demo viewer showing played moves, candidate origins, and territory.',
    },
  ],
  edges: [
    { from: 'engine', to: 'parse', label: 'stdin board and piece' },
    { from: 'parse', to: 'legal', label: 'Board, Piece and Player' },
    { from: 'legal', to: 'score', label: 'row-major origins' },
    { from: 'score', to: 'engine', label: 'stdout column row' },
    { from: 'engine', to: 'record', label: 'captured match turns' },
    { from: 'record', to: 'viewer', label: 'boards, moves and result' },
    { from: 'score', to: 'viewer', label: 'optional analysis' },
  ],
};

/**
 * First two turns of docs/example.filler (verbatim protocol text with LF endings)
 * used in the Protocol section to demonstrate turn parsing.
 */
export const GD_PROTOCOL_SAMPLE = [
  '$$$ exec p1 : [robots/grid_dominion]',
  'Anfield 22 16:',
  '    0123456789012345678901',
  '000 ......................',
  '001 ......................',
  '002 ......................',
  '003 ......................',
  '004 ....@.................',
  '005 ......................',
  '006 ......................',
  '007 ......................',
  '008 ......................',
  '009 ......................',
  '010 ......................',
  '011 .................$....',
  '012 ......................',
  '013 ......................',
  '014 ......................',
  '015 ......................',
  'Piece 2 1:',
  'OO',
].join('\n');

export interface BoardPreset {
  readonly id: string;
  readonly label: string;
  readonly width: number;
  readonly height: number;
}

export const GD_BOARD_PRESETS: readonly BoardPreset[] = [
  { id: '20x15', label: '20 × 15 (Standard)', width: 20, height: 15 },
  { id: '22x16', label: '22 × 16 (Repo Demo)', width: 22, height: 16 },
  { id: '30x20', label: '30 × 20 (Midfield)', width: 30, height: 20 },
  { id: '40x30', label: '40 × 30 (Frontier)', width: 40, height: 30 },
];

export const GD_SEED_PRESETS: readonly number[] = [7, 19, 42, 108, 2026];

export interface OpponentPreset {
  readonly id: 'random' | 'greedy' | 'bot';
  readonly label: string;
  readonly players: readonly ['bot', 'random' | 'greedy' | 'bot'];
}

export const GD_OPPONENTS: readonly OpponentPreset[] = [
  { id: 'random', label: 'Bot vs Random', players: ['bot', 'random'] },
  { id: 'greedy', label: 'Bot vs Greedy', players: ['bot', 'greedy'] },
  { id: 'bot', label: 'Bot vs Bot', players: ['bot', 'bot'] },
];

export interface TestModuleStat {
  readonly module: string;
  readonly group: 'core' | 'visualiser';
  readonly count: number;
  readonly scope: string;
}

/** Verified Rust #[test] counts at commit b2323b8 */
export const GD_TEST_BREAKDOWN: readonly TestModuleStat[] = [
  { module: 'src/game.rs', group: 'core', count: 28, scope: 'Legal placement, overlap & edge bounds' },
  { module: 'src/strategy.rs', group: 'core', count: 17, scope: 'Manhattan distance, multi-source BFS & ranking' },
  { module: 'src/parser.rs', group: 'core', count: 14, scope: '3rd-token player ID, Anfield & Piece parsing' },
  { module: 'src/main.rs', group: 'core', count: 12, scope: 'Turn loop, 0 0 fallback & stream recovery' },
  { module: 'src/visualizer/*', group: 'visualiser', count: 21, scope: 'Replay loading, stepping, state & analysis' },
];
