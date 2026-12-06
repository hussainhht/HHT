// Engine text protocol parser. Mirrors `src/parser.rs` (line-for-line semantics), plus
// the turn loop of `src/main.rs` and the legacy transcript reader of
// `src/visualizer/source.rs` (used for files such as `docs/example.filler`).

import { EMPTY, type Board, type Piece, type Player, type Position } from './types';

export type ParseErrorKind =
  | 'player-line'
  | 'anfield-header'
  | 'board-truncated'
  | 'board-row'
  | 'board-row-width'
  | 'board-symbol'
  | 'piece-header'
  | 'piece-truncated'
  | 'piece-row-width'
  | 'size'
  | 'no-turns';

export interface ParseError {
  readonly kind: ParseErrorKind;
  readonly message: string;
  /** 1-based line number in the input where the problem was detected, when known. */
  readonly line?: number;
}

export type ParseResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: ParseError };

function ok<T>(value: T): ParseResult<T> {
  return { ok: true, value };
}

function fail<T>(kind: ParseErrorKind, message: string, line?: number): ParseResult<T> {
  return line === undefined ? { ok: false, error: { kind, message } } : { ok: false, error: { kind, message, line } };
}

/**
 * Reads a string the way `BufRead::read_line` reads a stream: each call returns the next
 * line *including* its `\n` (so CRLF lines keep `\r\n`), the unterminated tail, or `null`
 * at end of input (the `Ok(0)` case).
 */
export class LineReader {
  private readonly text: string;
  private position = 0;
  private lines = 0;

  constructor(text: string) {
    this.text = text;
  }

  readLine(): string | null {
    if (this.position >= this.text.length) return null;
    const newline = this.text.indexOf('\n', this.position);
    const end = newline === -1 ? this.text.length : newline + 1;
    const line = this.text.slice(this.position, end);
    this.position = end;
    this.lines++;
    return line;
  }

  /** Number of lines consumed so far (the 1-based number of the last line read). */
  get lineNumber(): number {
    return this.lines;
  }
}

/** Rust `str::split_whitespace`. */
function splitWhitespace(line: string): string[] {
  return line.split(/\s+/).filter((part) => part.length > 0);
}

/** Rust `str::parse::<usize>()`: optional leading `+`, ASCII digits only. */
function parseUsize(text: string | undefined): number | null {
  if (text === undefined || !/^\+?[0-9]+$/.test(text)) return null;
  const value = Number(text);
  // usize is 64-bit in the original; anything beyond a safe integer could never be allocated here.
  return Number.isSafeInteger(value) ? value : null;
}

/** Rust `trim_end_matches(':')`. */
function trimEndColons(text: string): string {
  let end = text.length;
  while (end > 0 && text[end - 1] === ':') end--;
  return text.slice(0, end);
}

/** parser.rs:5-11 — the third whitespace token decides the player; the path is ignored. */
export function parsePlayer(line: string): Player | null {
  const token = splitWhitespace(line)[2];
  if (token === 'p1') return 1;
  if (token === 'p2') return 2;
  return null;
}

/** parser.rs:13-25 */
export function parseAnfieldSize(line: string): { width: number; height: number } | null {
  const parts = splitWhitespace(line);
  if (parts.length < 3 || parts[0] !== 'Anfield') return null;
  const width = parseUsize(parts[1]);
  if (width === null) return null;
  const height = parseUsize(trimEndColons(parts[2] ?? ''));
  if (height === null) return null;
  return { width, height };
}

/** parser.rs:27-34 — skips the row number, returns the characters of the second token. */
export function parseBoardRow(line: string): string[] | null {
  const parts = splitWhitespace(line);
  const row = parts[1];
  if (parts[0] === undefined || row === undefined) return null;
  return Array.from(row);
}

/** parser.rs:36-64 — reads the column-index line, then `height` rows of exactly `width` cells. */
export function parseBoard(input: LineReader, header: string): ParseResult<Board> {
  const size = parseAnfieldSize(header);
  if (size === null) return fail('anfield-header', `expected "Anfield W H:", got ${JSON.stringify(header.trim())}`);
  const { width, height } = size;

  // Skip the column-index line that follows the header (EOF here is not an error, as in Rust).
  input.readLine();

  const cells: string[] = [];
  for (let row = 0; row < height; row++) {
    const line = input.readLine();
    if (line === null) return fail('board-truncated', `board ended after ${row} of ${height} rows`, input.lineNumber);
    const parsed = parseBoardRow(line);
    if (parsed === null) return fail('board-row', `row ${row} is not "NNN <cells>"`, input.lineNumber);
    if (parsed.length !== width) {
      return fail('board-row-width', `row ${row} has ${parsed.length} cells, expected ${width}`, input.lineNumber);
    }
    for (const ch of parsed) cells.push(ch);
  }

  return ok({ width, height, cells });
}

/** parser.rs:66-83 */
export function parsePieceSize(line: string): { width: number; height: number } | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('Piece ')) return null;
  const parts = splitWhitespace(trimEndColons(trimmed));
  if (parts.length !== 3) return null;
  const width = parseUsize(parts[1]);
  const height = parseUsize(parts[2]);
  if (width === null || height === null) return null;
  return { width, height };
}

/** parser.rs:85-111 — every non-`.` character is an occupied offset; CRLF is trimmed. */
export function parsePiece(input: LineReader, header: string): ParseResult<Piece> {
  const size = parsePieceSize(header);
  if (size === null) return fail('piece-header', `expected "Piece W H:", got ${JSON.stringify(header.trim())}`);
  const { width, height } = size;
  const occupied: Position[] = [];

  for (let row = 0; row < height; row++) {
    const line = input.readLine();
    if (line === null) return fail('piece-truncated', `piece ended after ${row} of ${height} rows`, input.lineNumber);
    const chars = Array.from(line.trimEnd());
    if (chars.length !== width) {
      return fail('piece-row-width', `piece row ${row} has ${chars.length} cells, expected ${width}`, input.lineNumber);
    }
    chars.forEach((ch, column) => {
      if (ch !== EMPTY) occupied.push({ row, column });
    });
  }

  return ok({ width, height, occupied });
}

/** main.rs:59-73 — reads lines until one (after leading whitespace) starts with `prefix`. */
function readHeader(input: LineReader, prefix: string): string | null {
  for (;;) {
    const line = input.readLine();
    if (line === null) return null;
    if (line.trimStart().startsWith(prefix)) return line;
  }
}

export type EngineTurn =
  | { readonly ok: true; readonly board: Board; readonly piece: Piece }
  | { readonly ok: false; readonly error: ParseError };

export interface EngineStream {
  /** `null` only when the input was empty (the bot then prints nothing). */
  readonly player: Player | null;
  readonly turns: readonly EngineTurn[];
}

/**
 * The input side of `main.rs::run` (main.rs:17-57): a player line, then Anfield + Piece pairs
 * until EOF. Unrelated lines between turns are skipped; an unreadable turn is kept as an
 * error turn (the bot answers `0 0` for it); EOF before a Piece header ends the game silently.
 */
export function parseEngineStream(text: string): ParseResult<EngineStream> {
  const input = new LineReader(text);
  const first = input.readLine();
  if (first === null) return ok({ player: null, turns: [] });

  const player = parsePlayer(first);
  if (player === null) {
    return fail('player-line', `could not detect player from ${JSON.stringify(first.trimEnd())}`, 1);
  }

  const turns: EngineTurn[] = [];
  for (;;) {
    const anfield = readHeader(input, 'Anfield');
    if (anfield === null) break;
    const board = parseBoard(input, anfield);

    const pieceHeader = readHeader(input, 'Piece');
    if (pieceHeader === null) break;
    const piece = parsePiece(input, pieceHeader);

    if (board.ok && piece.ok) turns.push({ ok: true, board: board.value, piece: piece.value });
    else if (!board.ok) turns.push({ ok: false, error: board.error });
    else if (!piece.ok) turns.push({ ok: false, error: piece.error });
  }

  return ok({ player, turns });
}

export interface TranscriptTurn {
  readonly player: Player;
  readonly board: Board;
  readonly piece: Piece;
}

const MAX_INPUT_CELLS = 1_000_000; // source.rs:12

function validateSize(size: { width: number; height: number }, label: string, turn: number): ParseError | null {
  if (size.width === 0 || size.height === 0) {
    return { kind: 'size', message: `Turn ${turn}: ${label} dimensions must be greater than zero` };
  }
  if (size.width * size.height > MAX_INPUT_CELLS) {
    return { kind: 'size', message: `Turn ${turn}: ${label} exceeds ${MAX_INPUT_CELLS} cells` };
  }
  return null;
}

/** source.rs:242-261 */
function readTranscriptHeader(input: LineReader): string | null {
  for (;;) {
    const line = input.readLine();
    if (line === null) return null;
    const trimmed = line.trimStart();
    if (trimmed.startsWith('$$$') || trimmed.startsWith('Anfield') || trimmed.startsWith('Piece')) return line;
  }
}

/**
 * A recorded multi-turn transcript where `$$$ exec pN` lines may repeat to switch the side to
 * move (e.g. `docs/example.filler`). Mirrors the legacy replay reader in source.rs:50-117.
 */
export function parseTranscript(text: string): ParseResult<TranscriptTurn[]> {
  const input = new LineReader(text);
  const turns: TranscriptTurn[] = [];
  let player: Player | null = null;
  let header = readTranscriptHeader(input);

  while (header !== null) {
    const turn = turns.length + 1;
    const line = header;

    if (line.trimStart().startsWith('$$$')) {
      const tokens = splitWhitespace(line);
      if (tokens[0] !== '$$$' || tokens[1] !== 'exec') {
        return fail('player-line', `Turn ${turn}: expected a $$$ exec p1/p2 player line`, input.lineNumber);
      }
      player = parsePlayer(line);
      if (player === null) return fail('player-line', `Turn ${turn}: invalid player line (expected p1 or p2)`, input.lineNumber);
      header = readTranscriptHeader(input);
      if (header === null) return fail('player-line', `Turn ${turn}: player line has no following board`, input.lineNumber);
      continue;
    }

    if (player === null) {
      return fail('player-line', 'Replay must start with $$$ exec p1 : [name] or $$$ exec p2 : [name]', input.lineNumber);
    }
    const boardSize = parseAnfieldSize(line);
    if (boardSize === null) return fail('anfield-header', `Turn ${turn}: expected an Anfield WIDTH HEIGHT: header`, input.lineNumber);
    const boardSizeError = validateSize(boardSize, 'board', turn);
    if (boardSizeError !== null) return { ok: false, error: boardSizeError };
    const board = parseBoard(input, line);
    if (!board.ok) return board;
    if (board.value.cells.some((cell) => !'.@a$s'.includes(cell))) {
      return fail('board-symbol', `Turn ${turn}: unknown board symbol (use . @ a $ s)`, input.lineNumber);
    }

    const pieceHeader = readTranscriptHeader(input);
    if (pieceHeader === null) return fail('piece-header', `Turn ${turn}: missing Piece header`, input.lineNumber);
    const pieceSize = parsePieceSize(pieceHeader);
    if (pieceSize === null) return fail('piece-header', `Turn ${turn}: expected a Piece WIDTH HEIGHT: header`, input.lineNumber);
    const pieceSizeError = validateSize(pieceSize, 'piece', turn);
    if (pieceSizeError !== null) return { ok: false, error: pieceSizeError };
    const piece = parsePiece(input, pieceHeader);
    if (!piece.ok) return piece;

    turns.push({ player, board: board.value, piece: piece.value });
    header = readTranscriptHeader(input);
  }

  if (turns.length === 0) return fail('no-turns', 'Replay contains no complete turns');
  return ok(turns);
}
