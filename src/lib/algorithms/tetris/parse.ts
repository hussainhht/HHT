/**
 * Parser for the tetromino file format used by the Go `tetris-optimizer` CLI.
 *
 * Mirrors `tetris/parser.go` (commit 1ba7cd7) line for line: LF-only input,
 * 4x4 blocks separated by exactly one empty line, exactly four connected
 * `#` cells, normalised to the top-left corner and labelled in input order.
 */

/** One occupied cell of a piece, in normalised coordinates (min x/y are 0). */
export interface Cell {
  readonly x: number;
  readonly y: number;
}

/** A validated tetromino: four normalised cells plus its input-order label. */
export interface Piece {
  readonly label: string;
  readonly cells: readonly Cell[];
}

/** Reasons the Go CLI prints `ERROR` for during validation, as stable codes. */
export type TetrisInputErrorCode =
  | 'crlf'
  | 'empty'
  | 'line-count'
  | 'separator'
  | 'block-lines'
  | 'line-length'
  | 'characters'
  | 'cell-count'
  | 'disconnected';

/** Validation failure carrying the exact Go error message plus a stable code. */
export class TetrisInputError extends Error {
  readonly code: TetrisInputErrorCode;

  constructor(message: string, code: TetrisInputErrorCode) {
    super(message);
    this.name = 'TetrisInputError';
    this.code = code;
  }
}

const BLOCK_ROWS = 4;
const BLOCK_STRIDE = 5; // four rows plus one separator line
const CELLS_PER_PIECE = 4;

/** UTF-8 byte length, because Go validates `len(line)` in bytes, not runes. */
function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? 0;
    if (codePoint <= 0x7f) bytes += 1;
    else if (codePoint <= 0x7ff) bytes += 2;
    else if (codePoint <= 0xffff) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

/**
 * Parses and validates tetromino text.
 *
 * @throws {TetrisInputError} for every input the Go CLI rejects.
 */
export function parseTetrominoes(text: string): Piece[] {
  // Go rejects CRLF before looking at anything else (parser.go:17).
  if (text.includes('\r\n')) {
    throw new TetrisInputError('invalid: CRLF detected', 'crlf');
  }

  const lines = text.split('\n');
  // Only ONE optional trailing newline is allowed (parser.go:24).
  if (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  if (lines.length === 0) {
    throw new TetrisInputError('invalid: empty file', 'empty');
  }
  // Line count must satisfy 5k - 1 (parser.go:34).
  if ((lines.length + 1) % BLOCK_STRIDE !== 0) {
    throw new TetrisInputError('invalid: wrong number of lines', 'line-count');
  }

  const pieceCount = (lines.length + 1) / BLOCK_STRIDE;
  const pieces: Piece[] = [];

  for (let index = 0; index < pieceCount; index += 1) {
    const start = index * BLOCK_STRIDE;

    // Every block except the last must be followed by an empty line.
    if (index < pieceCount - 1 && lines[start + BLOCK_ROWS] !== '') {
      throw new TetrisInputError(
        'invalid: missing or invalid separator',
        'separator',
      );
    }

    const blockLines = lines.slice(start, start + BLOCK_ROWS);
    pieces.push(parseBlock(blockLines, index));
  }

  return pieces;
}

/** Parses one 4x4 block into a normalised, labelled piece. */
function parseBlock(lines: readonly string[], index: number): Piece {
  if (lines.length !== BLOCK_ROWS) {
    throw new TetrisInputError(
      'invalid: block must have exactly 4 lines',
      'block-lines',
    );
  }

  const points: Cell[] = [];
  for (let y = 0; y < BLOCK_ROWS; y += 1) {
    const line = lines[y] ?? '';
    if (utf8ByteLength(line) !== BLOCK_ROWS) {
      throw new TetrisInputError(
        'invalid: line must be exactly 4 characters',
        'line-length',
      );
    }

    for (let x = 0; x < line.length; x += 1) {
      const char = line[x];
      if (char === '#') {
        points.push({ x, y });
      } else if (char !== '.') {
        throw new TetrisInputError(
          "invalid: only '.' and '#' allowed",
          'characters',
        );
      }
    }
  }

  if (points.length !== CELLS_PER_PIECE) {
    throw new TetrisInputError(
      "invalid: must have exactly 4 '#' characters",
      'cell-count',
    );
  }
  if (!isConnected(points)) {
    throw new TetrisInputError('invalid: tetromino not connected', 'disconnected');
  }

  return {
    label: String.fromCharCode(65 + index), // 'A' + index, as in parser.go:99
    cells: normalize(points),
  };
}

/**
 * Connectivity test of parser.go:106: the summed count of occupied cardinal
 * neighbours must be 6 (chain) or 8 (square), the only values four connected
 * cells can produce.
 */
function isConnected(points: readonly Cell[]): boolean {
  const occupied = new Set(points.map((point) => `${point.x},${point.y}`));
  let adjacencySum = 0;

  for (const point of points) {
    if (occupied.has(`${point.x - 1},${point.y}`)) adjacencySum += 1;
    if (occupied.has(`${point.x + 1},${point.y}`)) adjacencySum += 1;
    if (occupied.has(`${point.x},${point.y - 1}`)) adjacencySum += 1;
    if (occupied.has(`${point.x},${point.y + 1}`)) adjacencySum += 1;
  }

  return adjacencySum === 6 || adjacencySum === 8;
}

/** Shifts cells so the minimum x and y are 0, preserving input order. */
function normalize(points: readonly Cell[]): Cell[] {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.y < minY) minY = point.y;
  }

  return points.map((point) => ({ x: point.x - minX, y: point.y - minY }));
}
