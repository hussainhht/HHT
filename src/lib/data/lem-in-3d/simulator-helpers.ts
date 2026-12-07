/**
 * Pure helpers for the Lem-in 3D colony simulator: view-space layout, ant
 * playback state and the transport reducer. No DOM, so Vitest can pin the
 * scaling maths and the clamping rules.
 */
import {
  formatTurn,
  LeminParseError,
  LeminSolveError,
  parseMap,
  schedule,
  selectPaths,
  type Graph,
  type LeminParseErrorCode,
  type LeminSolveErrorCode,
  type Path,
  type Schedule,
  type SearchBudget,
} from '@/lib/algorithms/lemin';

/** Design space of the SVG stage; user units, scaled by the rendered width. */
export const COLONY_VIEW = { width: 1000, height: 620, pad: 56 } as const;

export type LabelSide = 'left' | 'right' | 'below';

export interface LayoutRoom {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly isStart: boolean;
  readonly isEnd: boolean;
  /** Which side of the room the name is written, away from the tunnels. */
  readonly labelSide: LabelSide;
}

export interface LayoutEdge {
  readonly key: string;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface ColonyLayout {
  readonly width: number;
  readonly height: number;
  readonly rooms: readonly LayoutRoom[];
  readonly edges: readonly LayoutEdge[];
  /** Smallest distance between two room centres, in user units. */
  readonly minRoomGap: number;
}

/** Rendered sizes for the current stage width, all in user units. */
export interface ViewMetrics {
  readonly pxPerUnit: number;
  readonly roomRadius: number;
  readonly antRadius: number;
  readonly labelSize: number;
}

/**
 * Fits the map's real coordinates into the design box, preserving distance
 * ratios, and decides on which side each room name is written.
 */
export function computeColonyLayout(graph: Graph): ColonyLayout {
  const rooms = [...graph.rooms.values()];
  if (rooms.length === 0) {
    return { width: COLONY_VIEW.width, height: COLONY_VIEW.height, rooms: [], edges: [], minRoomGap: 0 };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const room of rooms) {
    if (room.x < minX) minX = room.x;
    if (room.x > maxX) maxX = room.x;
    if (room.y < minY) minY = room.y;
    if (room.y > maxY) maxY = room.y;
  }

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const innerW = COLONY_VIEW.width - 2 * COLONY_VIEW.pad;
  const innerH = COLONY_VIEW.height - 2 * COLONY_VIEW.pad;
  const scale = Math.min(
    spanX > 0 ? innerW / spanX : innerW,
    spanY > 0 ? innerH / spanY : innerH,
    150,
  );

  const offsetX = (COLONY_VIEW.width - spanX * scale) / 2 - minX * scale;
  const offsetY = (COLONY_VIEW.height - spanY * scale) / 2 - minY * scale;

  const project = (x: number, y: number): { x: number; y: number } => ({
    x: round(x * scale + offsetX),
    y: round(y * scale + offsetY),
  });

  const placed = new Map<string, LayoutRoom>();
  for (const room of rooms) {
    const point = project(room.x, room.y);
    let labelSide: LabelSide = 'below';
    if (spanX > 0) {
      if (room.x <= minX + spanX / 3) labelSide = 'left';
      else if (room.x >= maxX - spanX / 3) labelSide = 'right';
    }
    placed.set(room.name, {
      name: room.name,
      x: point.x,
      y: point.y,
      isStart: room.name === graph.start,
      isEnd: room.name === graph.end,
      labelSide,
    });
  }

  let minRoomGap = Infinity;
  for (let a = 0; a < rooms.length; a += 1) {
    for (let b = a + 1; b < rooms.length; b += 1) {
      const first = placed.get(rooms[a]?.name ?? '');
      const second = placed.get(rooms[b]?.name ?? '');
      if (!first || !second) continue;
      const gap = Math.hypot(first.x - second.x, first.y - second.y);
      if (gap > 0 && gap < minRoomGap) minRoomGap = gap;
    }
  }

  const edges: LayoutEdge[] = [];
  for (const [index, link] of graph.links.entries()) {
    const from = placed.get(link.a);
    const to = placed.get(link.b);
    if (!from || !to) continue;
    edges.push({ key: `${link.a}\u0000${link.b}\u0000${index}`, x1: from.x, y1: from.y, x2: to.x, y2: to.y });
  }

  return {
    width: COLONY_VIEW.width,
    height: COLONY_VIEW.height,
    rooms: [...placed.values()],
    edges,
    minRoomGap: Number.isFinite(minRoomGap) ? round(minRoomGap) : COLONY_VIEW.width,
  };
}

/**
 * Converts device pixels into the stage's user units so rooms, labels and ants
 * keep a constant optical size while the integer coordinates are auto-fitted.
 */
export function computeViewMetrics(layout: ColonyLayout, widthPx: number): ViewMetrics {
  const safeWidth = Number.isFinite(widthPx) && widthPx > 0 ? widthPx : COLONY_VIEW.width;
  const pxPerUnit = safeWidth / layout.width;
  const gapPx = Math.max(0, layout.minRoomGap) * pxPerUnit;
  const roomRadiusPx = clamp(Math.min(6.4, gapPx * 0.3), 2.4, 8);
  const antRadiusPx = clamp(roomRadiusPx * 0.5, 1.4, 3.4);
  const labelPx = clamp(roomRadiusPx * 1.65, 6.2, 11);
  return {
    pxPerUnit,
    roomRadius: round(roomRadiusPx / pxPerUnit),
    antRadius: round(antRadiusPx / pxPerUnit),
    labelSize: round(labelPx / pxPerUnit),
  };
}

/** Ant positions after `turnIndex` turns have been played (0 = all at start). */
export interface AntState {
  readonly positions: ReadonlyMap<number, string>;
  readonly launched: ReadonlySet<number>;
}

export function replayAnts(graph: Graph, result: Schedule, turnIndex: number): AntState {
  const positions = new Map<number, string>();
  for (let id = 1; id <= graph.antCount; id += 1) positions.set(id, graph.start);

  const launched = new Set<number>();
  const capped = Math.max(0, Math.min(turnIndex, result.turns.length));
  for (let index = 0; index < capped; index += 1) {
    const turn = result.turns[index];
    if (!turn) continue;
    for (const move of turn.moves) {
      positions.set(move.ant, move.to);
      launched.add(move.ant);
    }
  }

  return { positions, launched };
}

export type AntPhase = 'start' | 'transit' | 'arrived';

export interface AntPlacement {
  readonly id: number;
  readonly room: string;
  readonly x: number;
  readonly y: number;
  readonly phase: AntPhase;
  readonly routeIndex: number | null;
}

/** Room → selected-path index. Start and end are shared and get no tint. */
export function buildRouteIndex(graph: Graph, paths: readonly Path[]): ReadonlyMap<string, number> {
  const index = new Map<string, number>();
  paths.forEach((path, pathIndex) => {
    for (const room of path.rooms) {
      if (room === graph.end || room === graph.start) continue;
      if (!index.has(room)) index.set(room, pathIndex);
    }
  });
  return index;
}

/**
 * Turns ant positions into dot coordinates. Crowded rooms (start, end) get a
 * golden-angle spiral so every ant keeps a stable slot; ants that follow one
 * route are tinted by it.
 */
export function placeAnts(
  graph: Graph,
  layout: ColonyLayout,
  state: AntState,
  metrics: ViewMetrics,
  routeIndex: ReadonlyMap<string, number>,
  maxAnts = Infinity,
): AntPlacement[] {
  const roomByName = new Map(layout.rooms.map((room) => [room.name, room]));
  const selected = Math.min(graph.antCount, Math.max(0, Math.floor(maxAnts)));
  const byRoom = new Map<string, number[]>();
  for (let id = 1; id <= selected; id += 1) {
    const room = state.positions.get(id) ?? graph.start;
    const list = byRoom.get(room);
    if (list) list.push(id);
    else byRoom.set(room, [id]);
  }

  const step = metrics.antRadius * 2.6;
  const placed: AntPlacement[] = [];
  for (const [roomName, ids] of byRoom) {
    const room = roomByName.get(roomName);
    if (!room) continue;
    ids.sort((a, b) => a - b);
    ids.forEach((id, slot) => {
      const angle = slot * 2.399963229728653;
      const radius = ids.length === 1 ? 0 : step * Math.sqrt(slot + 0.5);
      placed.push({
        id,
        room: roomName,
        x: round(room.x + Math.cos(angle) * radius),
        y: round(room.y + Math.sin(angle) * radius),
        phase: roomName === graph.start ? 'start' : roomName === graph.end ? 'arrived' : 'transit',
        routeIndex: roomName === graph.start || roomName === graph.end ? null : routeIndex.get(roomName) ?? null,
      });
    });
  }

  return placed;
}

export interface TurnStats {
  readonly turn: number;
  readonly total: number;
  readonly atStart: number;
  readonly inTunnels: number;
  readonly arrived: number;
}

export function describeTurn(graph: Graph, result: Schedule, turnIndex: number): TurnStats {
  const { positions } = replayAnts(graph, result, turnIndex);
  let atStart = 0;
  let arrived = 0;
  for (const room of positions.values()) {
    if (room === graph.start) atStart += 1;
    else if (room === graph.end) arrived += 1;
  }
  return {
    turn: Math.max(0, Math.min(turnIndex, result.turns.length)),
    total: result.turns.length,
    atStart,
    inTunnels: graph.antCount - atStart - arrived,
    arrived,
  };
}

/** Canonical `L1-room L2-room` line for the turn that just played. */
export function turnLine(result: Schedule, turnIndex: number): string {
  const turn = result.turns[Math.max(0, turnIndex) - 1];
  return turn ? formatTurn(turn) : '';
}

export interface PathSummary {
  readonly index: number;
  readonly hue: string;
  readonly rooms: readonly string[];
  readonly tunnels: number;
  readonly ants: number;
}

export function summarisePaths(
  result: Schedule,
  hueFor: (index: number) => string,
): PathSummary[] {
  return result.paths.map((path, index) => ({
    index,
    hue: hueFor(index),
    rooms: path.rooms,
    tunnels: Math.max(0, path.rooms.length - 1),
    ants: result.distribution[index] ?? 0,
  }));
}

/* ── Transport state ─────────────────────────────────────────────────────── */

export interface PlaybackState {
  readonly turn: number;
  readonly total: number;
  readonly playing: boolean;
}

export type PlaybackAction =
  | { readonly type: 'load'; readonly total: number }
  | { readonly type: 'next' }
  | { readonly type: 'prev' }
  | { readonly type: 'seek'; readonly turn: number }
  | { readonly type: 'tick' }
  | { readonly type: 'play' }
  | { readonly type: 'pause' }
  | { readonly type: 'toggle' };

export function initialPlayback(total = 0): PlaybackState {
  return { turn: 0, total: Math.max(0, Math.floor(total)), playing: false };
}

/** Clamping transport reducer. A manual step always pauses the replay. */
export function reducePlayback(state: PlaybackState, action: PlaybackAction): PlaybackState {
  switch (action.type) {
    case 'load':
      return { turn: 0, total: Math.max(0, Math.floor(action.total)), playing: false };
    case 'next':
      return { ...state, turn: Math.min(state.total, state.turn + 1), playing: false };
    case 'prev':
      return { ...state, turn: Math.max(0, state.turn - 1), playing: false };
    case 'seek': {
      const turn = Number.isFinite(action.turn) ? Math.round(action.turn) : state.turn;
      return { ...state, turn: Math.max(0, Math.min(state.total, turn)), playing: false };
    }
    case 'tick':
      return state.turn >= state.total
        ? { ...state, playing: false }
        : { ...state, turn: state.turn + 1 };
    case 'play':
      if (state.total === 0) return { ...state, playing: false };
      return { turn: state.turn >= state.total ? 0 : state.turn, total: state.total, playing: true };
    case 'pause':
      return { ...state, playing: false };
    case 'toggle':
      return reducePlayback(state, { type: state.playing ? 'pause' : 'play' });
    default:
      return state;
  }
}

/* ── Solving the editor input ────────────────────────────────────────────── */

export type SolveOutcome =
  | { readonly ok: true; readonly graph: Graph; readonly result: Schedule }
  | {
      readonly ok: false;
      readonly kind: 'parse' | 'solve';
      readonly code: LeminParseErrorCode | LeminSolveErrorCode;
      readonly message: string;
      readonly line: number | null;
    };

/** Parses and solves map text, reporting failures as data instead of throws. */
export function solveMapText(text: string, budget?: SearchBudget): SolveOutcome {
  let graph: Graph;
  try {
    graph = parseMap(text);
  } catch (error) {
    if (error instanceof LeminParseError) {
      return { ok: false, kind: 'parse', code: error.code, message: error.message, line: error.line };
    }
    throw error;
  }

  try {
    const paths = budget === undefined ? selectPaths(graph) : selectPaths(graph, budget);
    return { ok: true, graph, result: schedule(graph, paths) };
  } catch (error) {
    if (error instanceof LeminSolveError) {
      return { ok: false, kind: 'solve', code: error.code, message: error.message, line: null };
    }
    throw error;
  }
}

/** Human-readable label for a failed solve. */
export function describeOutcomeFailure(outcome: SolveOutcome): { code: string; message: string } {
  if (outcome.ok) return { code: '', message: '' };
  const codes: Record<string, string> = {
    'budget-exceeded': 'SEARCH BUDGET',
    'no-path': 'NO ROUTE',
    blocked: 'BLOCKED',
    stalled: 'STALLED',
  };
  return {
    code: codes[outcome.code] ?? outcome.code.replaceAll('-', ' ').toUpperCase(),
    message: outcome.message,
  };
}

/** Short one-line prose for the live region after a step. */
export function describeStep(stats: TurnStats, line: string): string {
  if (stats.turn === 0) {
    return `Turn 0 of ${stats.total}. ${stats.atStart} ants at the start room.`;
  }
  const moves = line.trim() === '' ? 'no moves' : line;
  return `Turn ${stats.turn} of ${stats.total}: ${moves}. ${stats.atStart} at start, ${stats.inTunnels} in tunnels, ${stats.arrived} arrived.`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
