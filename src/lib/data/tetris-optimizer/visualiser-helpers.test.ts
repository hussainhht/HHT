import { describe, expect, it } from 'vitest';
import { TO_FIXTURES, pieceHue } from './fixtures';
import {
  areaLowerBound,
  createTraceSession,
  formatStoppedLabel,
  pumpTraceChunk,
  translatedCellsForPiece,
  validateTetrominoInput,
} from './visualiser-helpers';

describe('tetris-optimizer visualiser helpers', () => {
  it('computes area lower bound ceil(sqrt(4n)) and cycles 7 piece hues', () => {
    expect(areaLowerBound(0)).toBe(0);
    expect(areaLowerBound(1)).toBe(2);
    expect(areaLowerBound(2)).toBe(3);
    expect(areaLowerBound(4)).toBe(4);
    expect(areaLowerBound(5)).toBe(5);
    expect(pieceHue('A')).toBe(pieceHue('H'));
  });

  it('validates official fixtures and surfaces typed parse errors inline', () => {
    const valid = validateTetrominoInput(TO_FIXTURES[0]!.input);
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.pieces.length).toBe(2);
      expect(valid.minSize).toBe(3);
    }

    const badChar = validateTetrominoInput('...#\n...#\n...X\n...#');
    expect(badChar).toEqual({
      ok: false,
      code: 'characters',
      message: "invalid: only '.' and '#' allowed",
    });

    const disconnected = validateTetrominoInput('#...\n#...\n....\n..##');
    expect(disconnected).toEqual({
      ok: false,
      code: 'disconnected',
      message: 'invalid: tetromino not connected',
    });
  });

  it('pumps trace chunks to solved state for valid02 and matches expected board', () => {
    const fixture = TO_FIXTURES.find((f) => f.id === 'valid02');
    expect(fixture).toBeDefined();
    if (!fixture) return;

    const parsed = validateTetrominoInput(fixture.input);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const session = createTraceSession(parsed.pieces, 5000);
    let clock = 0;
    while (!session.exhausted) {
      pumpTraceChunk(session, 10, 5, () => clock++);
    }
    expect(session.status).toBe('solved');
    const last = session.frames[session.frames.length - 1]!;
    expect(last.size).toBe(4);
    expect(last.board).toEqual(['.AA.', 'AABB', 'CCBB', '.CC.']);
    expect(last.depth).toBe(3);
  });

  it('caps hardexample cleanly via maxSteps and emits stopped state', () => {
    const hard = TO_FIXTURES.find((f) => f.id === 'hardexample');
    expect(hard).toBeDefined();
    if (!hard) return;

    const parsed = validateTetrominoInput(hard.input);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const session = createTraceSession(parsed.pieces, 250);
    while (!session.exhausted) {
      pumpTraceChunk(session, 50, 10);
    }
    expect(session.status).toBe('aborted');
    const last = session.frames[session.frames.length - 1]!;
    expect(last.eventType).toBe('aborted');
    expect(last.tries).toBe(250);
    expect(formatStoppedLabel(last.tries, 250)).toBe('Stopped at 250 steps (cap 250)');
  });

  it('translates active piece cells to probe origin', () => {
    const parsed = validateTetrominoInput(TO_FIXTURES[0]!.input);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const cells = translatedCellsForPiece(parsed.pieces, 'A', 2, 1);
    expect(cells).toEqual([
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 2, y: 3 },
      { x: 2, y: 4 },
    ]);
  });
});
