/**
 * Pure helpers for the Lem-in 3D colony simulator: view-space layout, ant
 * playback state, tunnel highlighting, frame interpolation and the transport
 * reducer. No DOM, so Vitest can pin the scaling maths and clamping rules.
 */
import {
  formatTurn,
  trySolve,
  type Graph,
  type LeminParseErrorCode,
  type LeminSolveErrorCode,
  type Path,
  type Schedule,
  type SearchBudget,
} from '@/lib/algorithms/lemin';

/** Design space of the SVG stage; user units, scaled by the rendered width. */
export const COLONY_VIEW = { width: 1000, height: 600, pad: 72 } as const;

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
  readonly a: string;
  readonly b: string;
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

/** Canonical undirected key for a tunnel between two rooms. */
export function tunnelKey(a: string, b: string): string {
  return a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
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
      if (room.x <= minX + spanX * 0.12) labelSide = 'left';
      else if (room.x >= maxX - spanX * 0.12) labelSide = 'right';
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
  for (const link of graph.links) {
    const from = placed.get(link.a);
    const to = placed.get(link.b);
    if (!from || !to) continue;
    edges.push({
      key: tunnelKey(link.a, link.b),
      a: link.a,
      b: link.b,
      x1: from.x,
      y1: from.y,
      x2: to.x,
      y2: to.y,
    });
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
 * keep a consistent optical size while coordinates are auto-fitted.
 */
export function computeViewMetrics(layout: ColonyLayout, widthPx: number): ViewMetrics {
  const safeWidth = Number.isFinite(widthPx) && widthPx > 0 ? widthPx : COLONY_VIEW.width;
  const pxPerUnit = safeWidth / layout.width;
  const gapPx = Math.max(0, layout.minRoomGap) * pxPerUnit;
  const roomRadiusPx = clamp(Math.min(7.5, gapPx * 0.28), 3, 9);
  const antRadiusPx = clamp(roomRadiusPx * 0.56, 2.2, 4.4);
  const labelPx = clamp(roomRadiusPx * 1.65, 8.5, 12);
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
  readonly moving: boolean;
}

/** Room → selected-path index. Start and end are shared and get no single tint. */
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

/** Undirected tunnel key → selected-path index (0..k-1). */
export function buildPathEdgeIndex(graph: Graph, paths: readonly Path[]): ReadonlyMap<string, number> {
  const index = new Map<string, number>();
  paths.forEach((path, pathIndex) => {
    let prev = graph.start;
    for (const room of path.rooms) {
      const key = tunnelKey(prev, room);
      if (!index.has(key)) index.set(key, pathIndex);
      prev = room;
    }
  });
  return index;
}

/** Undirected tunnel keys actively traversed on `turnIndex` (1-based). */
export function activeTunnelKeys(result: Schedule, turnIndex: number): ReadonlySet<string> {
  const active = new Set<string>();
  const turn = result.turns[turnIndex - 1];
  if (!turn) return active;
  for (const move of turn.moves) {
    active.add(tunnelKey(move.from, move.to));
  }
  return active;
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

  const step = metrics.antRadius * 2.25;
  const placed: AntPlacement[] = [];
  for (const [roomName, ids] of byRoom) {
    const room = roomByName.get(roomName);
    if (!room) continue;
    ids.sort((a, b) => a - b);
    ids.forEach((id, slot) => {
      const angle = slot * 2.399963229728653;
      const radius = ids.length === 1 ? 0 : Math.min(metrics.roomRadius * 2.4, step * Math.sqrt(slot + 0.5));
      placed.push({
        id,
        room: roomName,
        x: round(room.x + Math.cos(angle) * radius),
        y: round(room.y + Math.sin(angle) * radius),
        phase: roomName === graph.start ? 'start' : roomName === graph.end ? 'arrived' : 'transit',
        routeIndex: roomName === graph.start || roomName === graph.end ? null : routeIndex.get(roomName) ?? null,
        moving: false,
      });
    });
  }

  return placed;
}

/**
 * Interpolates ant coordinates along their tunnel segments for a turn
 * transition (`progress` in `[0, 1]`). Under reduced motion or instant scrub,
 * pass `progress = 1`.
 */
export function computeAntFrame(
  graph: Graph,
  layout: ColonyLayout,
  result: Schedule,
  turnIndex: number,
  progress: number,
  metrics: ViewMetrics,
  routeIndex: ReadonlyMap<string, number>,
  edgeIndex: ReadonlyMap<string, number>,
  maxAnts = Infinity,
): AntPlacement[] {
  const clampedTurn = Math.max(0, Math.min(turnIndex, result.turns.length));
  const t = clamp(Number.isFinite(progress) ? progress : 1, 0, 1);

  const targetState = replayAnts(graph, result, clampedTurn);
  const targetPlaced = placeAnts(graph, layout, targetState, metrics, routeIndex, maxAnts);
  const turn = clampedTurn > 0 ? result.turns[clampedTurn - 1] : undefined;

  if (!turn || t >= 1) {
    if (!turn) return targetPlaced;
    const movedIds = new Set(turn.moves.map((m) => m.ant));
    return targetPlaced.map((ant) => ({ ...ant, moving: movedIds.has(ant.id) }));
  }

  const prevState = replayAnts(graph, result, clampedTurn - 1);
  const prevPlaced = placeAnts(graph, layout, prevState, metrics, routeIndex, maxAnts);
  const prevById = new Map(prevPlaced.map((ant) => [ant.id, ant]));
  const moveById = new Map(turn.moves.map((move) => [move.ant, move]));
  const roomByName = new Map(layout.rooms.map((room) => [room.name, room]));

  // Smoothstep easing so tunnel gliding feels crisp without overshoot.
  const eased = t * t * (3 - 2 * t);

  return targetPlaced.map((ant) => {
    const move = moveById.get(ant.id);
    if (!move) return ant;
    const fromRoom = roomByName.get(move.from);
    const toRoom = roomByName.get(move.to);
    const prev = prevById.get(ant.id);
    const startX = fromRoom?.x ?? prev?.x ?? ant.x;
    const startY = fromRoom?.y ?? prev?.y ?? ant.y;
    const endX = toRoom?.x ?? ant.x;
    const endY = toRoom?.y ?? ant.y;
    const moveRoute = edgeIndex.get(tunnelKey(move.from, move.to)) ?? ant.routeIndex ?? prev?.routeIndex ?? null;
    return {
      ...ant,
      x: round(startX + (endX - startX) * eased),
      y: round(startY + (endY - startY) * eased),
      phase: 'transit',
      routeIndex: moveRoute,
      moving: true,
    };
  });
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
  /** Number of tunnel hops from start to end (`rooms.length`, since start is omitted). */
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
    tunnels: path.rooms.length,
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
      readonly kind: 'parse' | 'budget-exceeded' | 'solve';
      readonly code: LeminParseErrorCode | LeminSolveErrorCode;
      readonly message: string;
      readonly line: number | null;
    };

/** Parses and solves map text, reporting failures as typed data via `trySolve`. */
export function solveMapText(text: string, budget?: SearchBudget): SolveOutcome {
  const outcome = trySolve(text, budget);
  if (outcome.ok) {
    const { graph, ...result } = outcome.solution;
    return { ok: true, graph, result };
  }
  if (outcome.kind === 'parse') {
    return {
      ok: false,
      kind: 'parse',
      code: outcome.code,
      message: outcome.message,
      line: outcome.line,
    };
  }
  return {
    ok: false,
    kind: outcome.kind,
    code: outcome.code,
    message: outcome.message,
    line: null,
  };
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
    return `Turn 0 of ${stats.total}. ${stats.atStart} ants waiting at start.`;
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
