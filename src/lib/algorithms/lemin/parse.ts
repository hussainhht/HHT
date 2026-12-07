/**
 * Parser for the lem-in map format used by the Go solver in
 * `hussainhht/3d-lim-in-solver` (`handles/exportinfo.go`, commit 630309b).
 *
 * The rules, their order and the quirks of the original are preserved:
 *
 * - the first non-comment line is the ant count (`exportinfo.go:49-67`);
 * - `##start` / `##end` announce the next room (`:70-97`);
 * - after the first tunnel no room definition is accepted (`:104-136`);
 * - a tunnel needs exactly one `-` and no whitespace (`:246-258`);
 * - room names may not start with `L` or contain `-` (`:232-243`);
 * - two rooms may not share a name or a coordinate (`:153-169`).
 *
 * One deviation: the Go parser calls `log.Fatal` for more than 1,000,000 ants
 * (`:60-62`) and exits; here that case is reported as a normal typed error.
 */

/** One room as written in the map (`name x y`). */
export interface Room {
  readonly name: string;
  readonly x: number;
  readonly y: number;
}

/** One undirected tunnel, kept in input order for display. */
export interface Link {
  readonly a: string;
  readonly b: string;
}

/** A validated map, ready for path selection. */
export interface Graph {
  readonly antCount: number;
  /** Rooms keyed by name, in definition order. */
  readonly rooms: ReadonlyMap<string, Room>;
  /** Tunnels in definition order, exactly as accepted by the parser. */
  readonly links: readonly Link[];
  /**
   * Undirected adjacency in tunnel insertion order. The order matters: the
   * BFS of `algorithm.go:50-89` walks `Room.Links` in this sequence, so it
   * decides which of several shortest paths is found first.
   */
  readonly adjacency: ReadonlyMap<string, readonly string[]>;
  readonly start: string;
  readonly end: string;
}

/** Every input the Go parser rejects, as stable codes. */
export type LeminParseErrorCode =
  | 'missing-ants'
  | 'invalid-ants'
  | 'too-many-ants'
  | 'duplicate-start'
  | 'duplicate-end'
  | 'command-after-links'
  | 'expected-room-after-command'
  | 'link-unknown-room'
  | 'self-loop'
  | 'duplicate-link'
  | 'room-after-links'
  | 'invalid-room-format'
  | 'invalid-room-name'
  | 'duplicate-room'
  | 'invalid-coordinates'
  | 'duplicate-coordinates'
  | 'missing-start'
  | 'missing-end'
  | 'unexpected-eof';

/** Parse failure carrying the Go wording, a stable code and the 1-based line. */
export class LeminParseError extends Error {
  readonly code: LeminParseErrorCode;
  /** 1-based input line, or `null` for whole-file problems. */
  readonly line: number | null;

  constructor(
    message: string,
    code: LeminParseErrorCode,
    line: number | null = null,
  ) {
    super(line === null ? message : `line ${line}: ${message}`);
    this.name = 'LeminParseError';
    this.code = code;
    this.line = line;
  }
}

/** Maximum ant count the Go parser accepts before calling `log.Fatal`. */
export const MAX_ANTS = 1_000_000;

const INTEGER = /^[+-]?\d+$/;

/**
 * Parses a lem-in map.
 *
 * @throws {LeminParseError} for every input the Go parser rejects.
 */
export function parseMap(text: string): Graph {
  // Go's bufio.ScanLines drops a trailing CR, so CRLF maps parse the same.
  const lines = text.split('\n').map(stripCarriageReturn);

  const rooms = new Map<string, Room>();
  const coordinates = new Map<string, string>(); // "x:y" -> room name
  const adjacency = new Map<string, string[]>();
  const links: Link[] = [];

  let antCount = 0;
  let parsedAnts = false;
  let linkSection = false;
  let expectStart = false;
  let expectEnd = false;
  let start: string | null = null;
  let end: string | null = null;

  for (let index = 0; index < lines.length; index += 1) {
    const lineNo = index + 1;
    const line = (lines[index] ?? '').trim();

    // Empty lines are skipped (exportinfo.go:44-46).
    if (line === '') continue;

    // Ant count: the first non-comment line (exportinfo.go:49-67).
    if (!parsedAnts) {
      if (line.startsWith('#')) continue;

      const ants = parseInteger(line);
      if (ants === null || ants <= 0) {
        throw new LeminParseError(`Invalid ants: ${line}`, 'invalid-ants', lineNo);
      }
      if (ants > MAX_ANTS) {
        throw new LeminParseError(
          'Too many ants (>1000000)',
          'too-many-ants',
          lineNo,
        );
      }

      antCount = ants;
      parsedAnts = true;
      continue;
    }

    // Commands and comments (exportinfo.go:70-101).
    if (line.startsWith('##')) {
      if (linkSection && (line === '##start' || line === '##end')) {
        throw new LeminParseError(
          `Command after links started: ${line}`,
          'command-after-links',
          lineNo,
        );
      }

      if (line === '##start') {
        if (start !== null) {
          throw new LeminParseError(
            `Duplicate start command: ${line}`,
            'duplicate-start',
            lineNo,
          );
        }
        expectStart = true;
        expectEnd = false;
      } else if (line === '##end') {
        if (end !== null) {
          throw new LeminParseError(
            `Duplicate end command: ${line}`,
            'duplicate-end',
            lineNo,
          );
        }
        expectEnd = true;
        expectStart = false;
      }
      continue;
    }

    if (line.startsWith('#')) continue; // normal comment (:99-101)

    // Tunnel (exportinfo.go:104-130).
    if (isLinkLine(line)) {
      linkSection = true;

      const [firstName, secondName] = parseLinkLine(line);
      if (!rooms.has(firstName) || !rooms.has(secondName)) {
        throw new LeminParseError(
          `Link references unknown room: ${line}`,
          'link-unknown-room',
          lineNo,
        );
      }
      addLink(firstName, secondName, adjacency, links, lineNo);

      if (expectStart || expectEnd) {
        throw new LeminParseError(
          `Expected room after command, found link: ${line}`,
          'expected-room-after-command',
          lineNo,
        );
      }
      continue;
    }

    // No room definitions once tunnels started (exportinfo.go:133-136).
    if (linkSection) {
      throw new LeminParseError(
        `Room definition after links started: ${line}`,
        'room-after-links',
        lineNo,
      );
    }

    // Room: `name x y` (exportinfo.go:139-181).
    const parts = line.split(/\s+/u);
    if (parts.length !== 3) {
      throw new LeminParseError(
        `Invalid room format: ${line}`,
        'invalid-room-format',
        lineNo,
      );
    }

    const name = parts[0] ?? '';
    if (!isValidRoomName(name)) {
      throw new LeminParseError(
        `Invalid room name: ${line}`,
        'invalid-room-name',
        lineNo,
      );
    }
    if (rooms.has(name)) {
      throw new LeminParseError(
        `Duplicate room name: ${line}`,
        'duplicate-room',
        lineNo,
      );
    }

    const x = parseInteger(parts[1] ?? '');
    const y = parseInteger(parts[2] ?? '');
    if (x === null || y === null) {
      throw new LeminParseError(
        `Invalid room coordinates: ${line}`,
        'invalid-coordinates',
        lineNo,
      );
    }

    const coordinateKey = `${x}:${y}`;
    if (coordinates.has(coordinateKey)) {
      throw new LeminParseError(
        `Duplicate room coordinates: ${line}`,
        'duplicate-coordinates',
        lineNo,
      );
    }

    rooms.set(name, { name, x, y });
    adjacency.set(name, []);
    coordinates.set(coordinateKey, name);

    if (expectStart) {
      start = name;
      expectStart = false;
    } else if (expectEnd) {
      end = name;
      expectEnd = false;
    }
  }

  // End-of-file checks, in the original order (exportinfo.go:188-203).
  if (!parsedAnts) {
    throw new LeminParseError('Missing ants line', 'missing-ants');
  }
  if (start === null) {
    throw new LeminParseError('Missing start room', 'missing-start');
  }
  if (end === null) {
    throw new LeminParseError('Missing end room', 'missing-end');
  }
  if (expectStart || expectEnd) {
    throw new LeminParseError(
      'File ended before room after start/end command',
      'unexpected-eof',
    );
  }

  return { antCount, rooms, links, adjacency, start, end };
}

/** Tunnels of a room, in insertion order (mirrors `Room.Links`). */
export function neighbors(graph: Graph, room: string): readonly string[] {
  return graph.adjacency.get(room) ?? [];
}

/** Removes the trailing CR of a CRLF line, as `bufio.ScanLines` does. */
function stripCarriageReturn(line: string): string {
  return line.endsWith('\r') ? line.slice(0, -1) : line;
}

/**
 * `strconv.Atoi` for the subset the parser accepts: optional sign and decimal
 * digits. Values outside the safe integer range are rejected instead of being
 * rounded, which is the only place coordinates may differ from Go.
 */
function parseInteger(text: string): number | null {
  if (!INTEGER.test(text)) return null;
  const value = Number(text);
  if (!Number.isSafeInteger(value)) return null;
  // `strconv.Atoi("-0")` is the integer 0, never negative zero.
  return value === 0 ? 0 : value;
}

/**
 * Room-name rules of `validateRoomName` (`exportinfo.go:232-243`): non-empty,
 * no leading `L`, no `-`.
 */
function isValidRoomName(name: string): boolean {
  return name !== '' && !name.startsWith('L') && !name.includes('-');
}

/**
 * Whether a trimmed line is a tunnel (`isLinkLine`, `exportinfo.go:246-258`):
 * no whitespace, exactly one hyphen, both sides non-empty.
 */
function isLinkLine(line: string): boolean {
  if (line.includes(' ') || line.includes('\t')) return false;
  const parts = line.split('-');
  if (parts.length !== 2) return false;
  return (parts[0] ?? '') !== '' && (parts[1] ?? '') !== '';
}

/** Splits a validated tunnel line into its two room names (`:261-264`). */
function parseLinkLine(line: string): [string, string] {
  const separator = line.indexOf('-');
  return [line.slice(0, separator), line.slice(separator + 1)];
}

/**
 * Adds an undirected tunnel with the constraints of `addLink`
 * (`exportinfo.go:267-284`): no self-loop, no duplicate; each side records
 * the other in insertion order.
 */
function addLink(
  first: string,
  second: string,
  adjacency: Map<string, string[]>,
  links: Link[],
  lineNo: number,
): void {
  if (first === second) {
    throw new LeminParseError(
      'Error adding link: self-loop is forbidden',
      'self-loop',
      lineNo,
    );
  }

  const firstLinks = adjacency.get(first) ?? [];
  if (firstLinks.includes(second)) {
    throw new LeminParseError(
      'Error adding link: duplicate link',
      'duplicate-link',
      lineNo,
    );
  }

  const secondLinks = adjacency.get(second) ?? [];
  firstLinks.push(second);
  secondLinks.push(first);
  adjacency.set(first, firstLinks);
  adjacency.set(second, secondLinks);
  links.push({ a: first, b: second });
}
