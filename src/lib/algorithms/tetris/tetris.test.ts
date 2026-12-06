import { describe, expect, it } from 'vitest';

import {
  parseTetrominoes,
  solve,
  solveSteps,
  TetrisInputError,
  TetrisSolveError,
  type Piece,
  type SolveStep,
  type TetrisInputErrorCode,
} from './index';

/** Builds fixture text with LF endings, regardless of how this file is saved. */
const text = (...lines: readonly string[]): string => lines.join('\n');

interface ValidFixture {
  readonly name: string;
  readonly input: string;
  readonly expected: readonly string[];
}

/**
 * Every valid fixture in hussainhht/tetris-optimizer at 1ba7cd7. Inputs are
 * the committed LF content; expected boards are the Go CLI's stdout for them.
 */
const VALID_FIXTURES: readonly ValidFixture[] = [
  {
    name: 'testdata/valid01.txt',
    input: text(
      '...#',
      '...#',
      '...#',
      '...#',
      '',
      '....',
      '....',
      '..##',
      '..##',
    ),
    expected: ['ABB.', 'ABB.', 'A...', 'A...'],
  },
  {
    name: 'testdata/valid02.txt',
    input: text(
      '....',
      '..##',
      '.##.',
      '....',
      '',
      '....',
      '.##.',
      '.##.',
      '....',
      '',
      '....',
      '....',
      '##..',
      '.##.',
    ),
    expected: ['.AA.', 'AABB', 'CCBB', '.CC.'],
  },
  {
    name: 'testdata/valid03.txt',
    input: text('#...', '#...', '#...', '#...'),
    expected: ['A...', 'A...', 'A...', 'A...'],
  },
  {
    name: 'testdata/valid_complex.txt',
    input: text(
      '....',
      '..##',
      '.##.',
      '....',
      '',
      '....',
      '..##',
      '..##',
      '....',
      '',
      '....',
      '.##.',
      '.##.',
      '....',
      '',
      '....',
      '....',
      '##..',
      '.##.',
      '',
      '#...',
      '#...',
      '#...',
      '#...',
      '',
      '....',
      '....',
      '....',
      '####',
    ),
    expected: ['.AABBE', 'AA.BBE', 'CCDD.E', 'CC.DDE', 'FFFF..', '......'],
  },
  {
    name: 'example/goodexample00.txt',
    input: text('....', '.##.', '.##.', '....'),
    expected: ['AA', 'AA'],
  },
  {
    name: 'example/goodexample01.txt',
    input: text('....', '.##.', '.##.', '....'),
    expected: ['AA', 'AA'],
  },
  {
    name: 'example/goodexample02.txt',
    input: text(
      '...#',
      '...#',
      '...#',
      '...#',
      '',
      '....',
      '....',
      '....',
      '####',
      '',
      '.###',
      '...#',
      '....',
      '....',
      '',
      '....',
      '..##',
      '.##.',
      '....',
    ),
    expected: ['ABBBB', 'ACCC.', 'A..C.', 'ADD..', 'DD...'],
  },
  {
    name: 'example/goodexample03.txt',
    input: text(
      '...#',
      '...#',
      '...#',
      '...#',
      '',
      '....',
      '....',
      '....',
      '####',
      '',
      '.###',
      '...#',
      '....',
      '....',
      '',
      '....',
      '..##',
      '.##.',
      '....',
      '',
      '....',
      '.##.',
      '.##.',
      '....',
      '',
      '....',
      '....',
      '##..',
      '.##.',
      '',
      '##..',
      '.#..',
      '.#..',
      '....',
      '',
      '....',
      '###.',
      '.#..',
      '....',
    ),
    expected: ['ABBBB.', 'ACCCEE', 'AFFCEE', 'A.FFGG', 'HHHDDG', '.HDD.G'],
  },
  {
    name: 'example/goodexample04.txt',
    input: text(
      '....',
      '.##.',
      '.##.',
      '....',
      '',
      '...#',
      '...#',
      '...#',
      '...#',
      '',
      '....',
      '..##',
      '.##.',
      '....',
      '',
      '....',
      '.##.',
      '.##.',
      '....',
      '',
      '....',
      '..#.',
      '.##.',
      '.#..',
      '',
      '.###',
      '...#',
      '....',
      '....',
      '',
      '##..',
      '.#..',
      '.#..',
      '....',
      '',
      '....',
      '..##',
      '.##.',
      '....',
      '',
      '##..',
      '.#..',
      '.#..',
      '....',
      '',
      '.#..',
      '.##.',
      '..#.',
      '....',
      '',
      '....',
      '###.',
      '.#..',
      '....',
    ),
    expected: [
      'AABKKK.',
      'AAB.KGG',
      'DDBFFFG',
      'DDBCCFG',
      '.ECCJII',
      'EEHHJJI',
      'EHH..JI',
    ],
  },
  {
    name: 'example/hardexample.txt',
    input: text(
      '....',
      '.##.',
      '.##.',
      '....',
      '',
      '.#..',
      '.##.',
      '.#..',
      '....',
      '',
      '....',
      '..##',
      '.##.',
      '....',
      '',
      '....',
      '.##.',
      '.##.',
      '....',
      '',
      '....',
      '..#.',
      '.##.',
      '.#..',
      '',
      '.###',
      '...#',
      '....',
      '....',
      '',
      '##..',
      '.#..',
      '.#..',
      '....',
      '',
      '....',
      '.##.',
      '.##.',
      '....',
      '',
      '....',
      '..##',
      '.##.',
      '....',
      '',
      '##..',
      '.#..',
      '.#..',
      '....',
      '',
      '.#..',
      '.##.',
      '..#.',
      '....',
      '',
      '....',
      '###.',
      '.#..',
      '....',
    ),
    expected: [
      'BLLLFFF',
      'BBLCC.F',
      'BECCKGG',
      'EEIIKKG',
      'EIIJJKG',
      'AADDJHH',
      'AADDJHH',
    ],
  },
];

interface InvalidFixture {
  readonly name: string;
  readonly input: string;
  readonly code: TetrisInputErrorCode;
  readonly message: string;
}

/** Every rejected fixture in the Go repository, plus derived edge cases. */
const INVALID_FIXTURES: readonly InvalidFixture[] = [
  {
    name: 'testdata/invalid_char.txt',
    input: text('...#', '...#', '...X', '...#'),
    code: 'characters',
    message: "invalid: only '.' and '#' allowed",
  },
  {
    name: 'testdata/invalid_disconnected.txt',
    input: text('#...', '#...', '....', '..##'),
    code: 'disconnected',
    message: 'invalid: tetromino not connected',
  },
  {
    name: 'testdata/invalid_empty.txt',
    input: '',
    code: 'empty',
    message: 'invalid: empty file',
  },
  {
    name: 'testdata/invalid_extra_blank.txt',
    input: text('...#', '...#', '...#', '...#', '', '', '....', '..##', '..##', '....'),
    code: 'line-count',
    message: 'invalid: wrong number of lines',
  },
  {
    name: 'testdata/invalid_missing_separator.txt',
    input: text('...#', '...#', '...#', '...#', '....', '..##', '..##', '....'),
    code: 'line-count',
    message: 'invalid: wrong number of lines',
  },
  {
    name: 'testdata/invalid_not_four.txt',
    input: text('...#', '...#', '...#', '....'),
    code: 'cell-count',
    message: "invalid: must have exactly 4 '#' characters",
  },
  {
    name: 'testdata/invalid_wrong_length.txt',
    input: text('...#.', '...#', '...#', '...#'),
    code: 'line-length',
    message: 'invalid: line must be exactly 4 characters',
  },
  {
    name: 'example/badexample00.txt',
    input: text('####', '...#', '....', '....'),
    code: 'cell-count',
    message: "invalid: must have exactly 4 '#' characters",
  },
  {
    name: 'example/badexample01.txt',
    input: text('...#', '..#.', '.#..', '#...'),
    code: 'disconnected',
    message: 'invalid: tetromino not connected',
  },
  {
    name: 'example/badexample02.txt',
    input: text('...#', '...#', '#...', '#...'),
    code: 'disconnected',
    message: 'invalid: tetromino not connected',
  },
  {
    name: 'example/badexample03.txt',
    input: text('....', '....', '....', '....'),
    code: 'cell-count',
    message: "invalid: must have exactly 4 '#' characters",
  },
  {
    name: 'example/badexample04.txt',
    input: text('..##', '....', '....', '##..'),
    code: 'disconnected',
    message: 'invalid: tetromino not connected',
  },
  {
    name: 'example/badexample05.txt',
    input: text(
      '...#',
      '...#',
      '...#',
      '...#',
      '....',
      '....',
      '....',
      '####',
      '',
      '',
      '.###',
      '...#',
      '....',
      '....',
      '',
      '....',
      '..##',
      '.##.',
      '....',
    ),
    code: 'separator',
    message: 'invalid: missing or invalid separator',
  },
];

/** Runs the parser and returns the error it must throw. */
function parseError(input: string): TetrisInputError {
  try {
    parseTetrominoes(input);
  } catch (error) {
    expect(error).toBeInstanceOf(TetrisInputError);
    return error as TetrisInputError;
  }
  throw new Error('expected parseTetrominoes to throw');
}

function countOccurrences(board: readonly string[], token: string): number {
  let count = 0;
  for (const row of board) {
    for (const char of row) {
      if (char === token) count += 1;
    }
  }
  return count;
}

/** Asserts that `piece` fully occupies the board at offset (`x`, `y`). */
function expectPlacedAt(
  step: SolveStep,
  piece: Piece,
  label: string,
): void {
  const { board, x, y } = step;
  if (board === undefined || x === undefined || y === undefined) {
    throw new Error(`expected a ${label} event with board and offset`);
  }
  for (const cell of piece.cells) {
    expect(board[y + cell.y]?.[x + cell.x]).toBe(label);
  }
}

describe('parseTetrominoes', () => {
  for (const fixture of VALID_FIXTURES) {
    it(`accepts ${fixture.name}`, () => {
      const pieces = parseTetrominoes(fixture.input);

      expect(pieces).toHaveLength((fixture.input.split('\n').length + 1) / 5);
      for (const [index, piece] of pieces.entries()) {
        expect(piece.cells).toHaveLength(4);
        expect(piece.label).toBe(String.fromCharCode(65 + index));
        expect(Math.min(...piece.cells.map((cell) => cell.x))).toBe(0);
        expect(Math.min(...piece.cells.map((cell) => cell.y))).toBe(0);
        expect(new Set(piece.cells.map((cell) => `${cell.x},${cell.y}`)).size).toBe(4);
      }
    });
  }

  it('normalises cells to the top-left with min x/y at 0', () => {
    const [piece] = parseTetrominoes(text('....', '....', '.##.', '.##.'));

    expect(piece?.cells).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ]);
  });

  it('preserves input order and labels pieces A, B, C', () => {
    const pieces = parseTetrominoes(
      text(
        '....',
        '.##.',
        '.##.',
        '....',
        '',
        '....',
        '.##.',
        '.##.',
        '....',
        '',
        '....',
        '.##.',
        '.##.',
        '....',
      ),
    );

    expect(pieces.map((piece) => piece.label)).toEqual(['A', 'B', 'C']);
    for (const piece of pieces) {
      expect(piece.cells).toEqual([
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 0, y: 1 },
        { x: 1, y: 1 },
      ]);
    }
  });

  it('accepts exactly one optional terminal newline', () => {
    const input = VALID_FIXTURES[0]?.input ?? '';

    expect(parseTetrominoes(`${input}\n`)).toHaveLength(2);
    expect(parseError(`${input}\n\n`).code).toBe('line-count');
  });

  it('rejects CRLF before anything else', () => {
    const crlf = VALID_FIXTURES[0]?.input.replace(/\n/g, '\r\n') ?? '';
    const error = parseError(crlf);

    expect(error.code).toBe('crlf');
    expect(error.message).toBe('invalid: CRLF detected');
  });

  it('treats whitespace-only and single-newline input like the Go parser', () => {
    expect(parseError('   ').code).toBe('line-count');
    expect(parseError('\n').code).toBe('line-count');
  });

  it('measures line length in UTF-8 bytes, as Go does', () => {
    const tooManyBytes = parseError(text('...é', '....', '....', '....'));
    expect(tooManyBytes.code).toBe('line-length');

    const fourBytes = parseError(text('é#.', '....', '....', '....'));
    expect(fourBytes.code).toBe('characters');
  });

  for (const fixture of INVALID_FIXTURES) {
    it(`rejects ${fixture.name} with the Go message`, () => {
      const error = parseError(fixture.input);

      expect(error.code).toBe(fixture.code);
      expect(error.message).toBe(fixture.message);
    });
  }
});

describe('solve', () => {
  for (const fixture of VALID_FIXTURES) {
    // hardexample.txt needs ~40s here (the Go CLI itself needs ~100s).
    const slow = fixture.name.includes('hardexample');
    const timeout = slow ? 240_000 : 10_000;
    // Run the ~40 s parity case only when SLOW=1 (keeps CI and agent loops fast).
    it.skipIf(slow && process.env['SLOW'] !== '1')(
      `reproduces the Go board for ${fixture.name}`,
      () => {
        const pieces = parseTetrominoes(fixture.input);
        const result = solve(pieces);

        expect(result.board).toEqual([...fixture.expected]);
        expect(result.size).toBe(fixture.expected.length);
        for (const row of result.board) {
          expect(row).toHaveLength(result.size);
        }

        const square = result.size * result.size;
        expect(square).toBeGreaterThanOrEqual(4 * pieces.length);
        expect(countOccurrences(result.board, '.')).toBe(square - 4 * pieces.length);
        for (const piece of pieces) {
          expect(countOccurrences(result.board, piece.label)).toBe(4);
        }
      },
      timeout,
    );
  }

  it('throws on an empty piece list', () => {
    expect(() => solve([])).toThrow(TetrisSolveError);
    expect(() => solve([])).toThrow('no tetrominoes to solve');
    expect(() => [...solveSteps([])]).toThrow('no tetrominoes to solve');
  });
});

describe('solveSteps', () => {
  it('ends on the same board as solve', () => {
    for (const fixture of [VALID_FIXTURES[0], VALID_FIXTURES[1], VALID_FIXTURES[3]]) {
      if (fixture === undefined) throw new Error('missing fixture');

      const pieces = parseTetrominoes(fixture.input);
      const events = [...solveSteps(pieces)];
      const last = events[events.length - 1];

      expect(last?.type).toBe('done');
      expect(last?.board).toEqual(solve(pieces).board);
      expect(events[0]?.type).toBe('grow');
      expect(events[0]?.size).toBe(Math.ceil(Math.sqrt(4 * pieces.length)));
    }
  });

  it('starts at the area lower bound, then grows', () => {
    const pieces = parseTetrominoes(VALID_FIXTURES[0]?.input ?? '');
    const sizes = [...solveSteps(pieces)]
      .filter((event) => event.type === 'grow')
      .map((event) => event.size);

    expect(sizes[0]).toBe(Math.ceil(Math.sqrt(4 * pieces.length)));
    expect(sizes).toEqual([...new Set(sizes)].sort((a, b) => a - b));
  });

  it('emits well-formed, balanced events for a two-piece puzzle', () => {
    const fixture = VALID_FIXTURES[0];
    if (fixture === undefined) throw new Error('missing fixture');

    const pieces = parseTetrominoes(fixture.input);
    const events = [...solveSteps(pieces)];
    const doneIndex = events.findIndex((event) => event.type === 'done');
    expect(doneIndex).toBeGreaterThan(0);

    let balance = 0;
    for (const [index, event] of events.entries()) {
      if (event.type === 'place' || event.type === 'remove') {
        if (event.board === undefined) throw new Error('missing board');
        expect(event.piece).toBeDefined();
        expect(event.x).toBeDefined();
        expect(event.y).toBeDefined();

        const piece = pieces.find((candidate) => candidate.label === event.piece);
        if (piece === undefined) throw new Error(`unknown piece ${event.piece}`);
        expectPlacedAt(event, piece, event.type === 'place' ? piece.label : '.');

        balance += event.type === 'place' ? 1 : -1;
        expect(balance).toBeGreaterThanOrEqual(0);
      } else if (event.type === 'done') {
        expect(event.board).toBeDefined();
      } else {
        expect(event.board).toBeUndefined();
      }

      if (index === doneIndex) expect(balance).toBe(pieces.length);
    }

    expect(events[doneIndex]?.type).toBe('done');
    expect(events.filter((event) => event.type === 'aborted')).toHaveLength(0);
  });

  it('is deterministic', () => {
    const pieces = parseTetrominoes(VALID_FIXTURES[1]?.input ?? '');

    expect(JSON.stringify([...solveSteps(pieces)])).toBe(
      JSON.stringify([...solveSteps(pieces)]),
    );
  });

  it('aborts cleanly after maxSteps probes', () => {
    const pieces = parseTetrominoes(VALID_FIXTURES[9]?.input ?? '');
    const events = [...solveSteps(pieces, { maxSteps: 5 })];
    const last = events[events.length - 1];

    expect(last?.type).toBe('aborted');
    expect(events.filter((event) => event.type === 'try')).toHaveLength(5);
    expect(events.some((event) => event.type === 'done')).toBe(false);
  });

  it('aborts immediately with a zero budget', () => {
    const pieces = parseTetrominoes(VALID_FIXTURES[0]?.input ?? '');

    expect([...solveSteps(pieces, { maxSteps: 0 })].map((event) => event.type)).toEqual([
      'grow',
      'aborted',
    ]);
  });
});
