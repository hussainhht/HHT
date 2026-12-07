import { describe, expect, it } from 'vitest';
import { Fraction } from '@/lib/algorithms/linear';
import { approx, formatFraction, fractionParts, rowName, speakFraction, variableName } from './format';
import {
  describeError,
  initialState,
  isIncomplete,
  labReducer,
  LIMITS,
  parseCells,
  type LabState,
} from './matrix';
import { clipLine, equationLabel, linesFromSystem, plotBounds, pointLabel, ticks, toSvg } from './plot';
import { PRESETS } from './presets';
import {
  compute,
  escapeHtml,
  fractionHtml,
  gridHtml,
  mathHtml,
  matrixAt,
  plotHtml,
  stepListHtml,
  stepView,
  summaryHtml,
  type Computation,
} from './render';
import { determinantInfo, highlightFor, rowRole, solutionLines } from './solution';

const f = (text: string): Fraction => Fraction.from(text);

function computed(cells: readonly (readonly string[])[], augmented = true): Computation {
  const outcome = compute(cells, augmented);
  if (!outcome.ok) throw new Error(outcome.errors.map(describeError).join('; '));
  return outcome.value;
}

function preset(id: string): Computation {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`no preset ${id}`);
  return computed(p.cells, p.augmented);
}

describe('format', () => {
  it('splits and prints exact fractions with a true minus sign', () => {
    expect(fractionParts(f('-6/8'))).toEqual({ sign: '−', num: '3', den: '4' });
    expect(formatFraction(f('5'))).toBe('5');
    expect(formatFraction(f('-0.5'))).toBe('−1/2');
    expect(speakFraction(f('-3/4'))).toBe('minus 3 over 4');
    expect(approx(f('1/3'))).toBe('0.3333');
    expect(variableName(12)).toBe('x₁₂');
    expect(rowName(0)).toBe('R1');
  });
});

describe('matrix reducer', () => {
  const start = initialState('unique');

  it('turns an edit into a custom matrix and rewinds the player', () => {
    const stepped = labReducer(start, { type: 'step', to: 4, max: 9 });
    const edited = labReducer(stepped, { type: 'cell', row: 0, col: 0, value: '3/4' });
    expect(edited.cells[0]?.[0]).toBe('3/4');
    expect(edited.presetId).toBeNull();
    expect(edited.step).toBe(0);
    expect(labReducer(edited, { type: 'cell', row: 0, col: 0, value: '3/4' })).toBe(edited);
  });

  it('keeps b last when columns are added or removed from an augmented matrix', () => {
    const wider = labReducer(start, { type: 'addCol' });
    expect(wider.cells[0]).toEqual(['2', '1', '-1', '0', '8']);
    expect(labReducer(wider, { type: 'removeCol' }).cells[0]).toEqual(['2', '1', '-1', '8']);
    const plain = labReducer(labReducer(start, { type: 'augmented', value: false }), { type: 'addCol' });
    expect(plain.cells[0]).toEqual(['2', '1', '-1', '8', '0']);
  });

  it('respects the size limits', () => {
    let state: LabState = start;
    for (let i = 0; i < 10; i++) state = labReducer(labReducer(state, { type: 'addRow' }), { type: 'addCol' });
    expect(state.cells).toHaveLength(LIMITS.maxRows);
    expect(state.cells[0]).toHaveLength(LIMITS.maxCols);
    for (let i = 0; i < 10; i++) state = labReducer(labReducer(state, { type: 'removeRow' }), { type: 'removeCol' });
    expect(state.cells).toHaveLength(1);
    expect(state.cells[0]).toHaveLength(2);
  });

  it('clamps stepping and restores presets', () => {
    expect(labReducer(start, { type: 'stepBy', delta: -1, max: 9 }).step).toBe(0);
    expect(labReducer(start, { type: 'step', to: 99, max: 9 }).step).toBe(9);
    const back = labReducer(labReducer(start, { type: 'addRow' }), { type: 'preset', id: 'none' });
    expect(back.presetId).toBe('none');
    expect(back.cells).toHaveLength(3);
    expect(labReducer(start, { type: 'preset', id: 'missing' })).toBe(start);
  });

  it('collects every invalid cell with a readable message', () => {
    const outcome = parseCells([['3/4', 'abc'], ['1/0', '0.5']]);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.errors.map((e) => [e.row, e.col])).toEqual([[0, 1], [1, 0]]);
    expect(describeError(outcome.errors[1]!)).toBe('Row 2, column 1: The denominator cannot be 0.');
  });

  it('knows unfinished typing from a mistake', () => {
    for (const text of ['', '-', '+', '.', '-.', '3/', '3/-']) expect(isIncomplete(text), text).toBe(true);
    for (const text of ['3', '3/4', '1/0', 'abc', '--1', '0.5']) expect(isIncomplete(text), text).toBe(false);
  });
});

describe('presets and conclusions', () => {
  it('classifies each preset as its label says', () => {
    expect(preset('unique').result.solution?.kind).toBe('unique');
    expect(preset('infinite').result.solution?.kind).toBe('infinite');
    expect(preset('none').result.solution?.kind).toBe('none');
    expect(preset('fractions').result.solution?.kind).toBe('unique');
    expect(preset('fractions').result.solution?.values?.some((v) => !v.isInteger())).toBe(true);
    expect(preset('lines').result.result.map((r) => r.map(String))).toEqual([['1', '0', '2'], ['0', '1', '1']]);
  });

  it('writes the unique, free-variable and zero-constant solutions', () => {
    const unique = preset('unique');
    expect(solutionLines(unique.result, unique.variables)).toEqual(['x₁ = 2', 'x₂ = 3', 'x₃ = −1']);
    const infinite = preset('infinite');
    expect(solutionLines(infinite.result, infinite.variables)).toEqual([
      'x₁ = 3 − (2/3)x₃',
      'x₂ = 3 − (1/3)x₃',
      'x₃ is free',
    ]);
    const zero = computed([['1', '-1', '0']]);
    expect(solutionLines(zero.result, zero.variables)).toEqual(['x₁ = x₂', 'x₂ is free']);
    expect(solutionLines(preset('none').result, 3)).toEqual([]);
  });

  it('gives a determinant only for square blocks', () => {
    expect(determinantInfo(preset('unique').matrix, true).value?.toString()).toBe('-1');
    expect(determinantInfo(preset('infinite').matrix, true).value?.toString()).toBe('0');
    expect(determinantInfo(preset('unique').matrix, false).value).toBeNull();
    expect(determinantInfo([[f('1'), f('2')], [f('3'), f('4')]], false).value?.toString()).toBe('-2');
  });

  it('assigns pivot, target and source roles per operation', () => {
    const steps = preset('unique').result.steps;
    const eliminate = steps.find((s) => s.op === 'eliminate')!;
    const h = highlightFor(eliminate);
    expect(rowRole(h, eliminate.rows[0]!)).toBe('target');
    expect(rowRole(h, eliminate.rows[1]!)).toBe('source');
    expect(highlightFor(steps.find((s) => s.op === 'scale')!).sourceRow).toBeNull();
    expect(rowRole(null, 0)).toBe('none');
  });
});

describe('plot geometry', () => {
  it('labels equations with the same variable names as the matrix', () => {
    expect(equationLabel(f('1/2'), f('1'), f('2'))).toBe('(1/2)x₁ + x₂ = 2');
    expect(equationLabel(f('0'), f('-1'), f('3'))).toBe('−x₂ = 3');
    expect(linesFromSystem(preset('lines').matrix)).toHaveLength(2);
    expect(linesFromSystem([[f('0'), f('0'), f('1')]])).toEqual([]);
  });

  it('clips lines to the window and maps them to SVG space', () => {
    const bounds = plotBounds({ x: 2, y: 1 });
    expect(bounds).toEqual({ xMin: -5, xMax: 5, yMin: -5, yMax: 5 });
    expect(clipLine({ a: 0, b: 1, c: 2 }, bounds)).toEqual([{ x: -5, y: 2 }, { x: 5, y: 2 }]);
    expect(clipLine({ a: 1, b: 0, c: 99 }, bounds)).toBeNull();
    expect(toSvg({ x: -5, y: 5 }, bounds, { width: 100, height: 100 })).toEqual({ x: 0, y: 0 });
  });

  it('keeps the tick count small for any window size', () => {
    for (const radius of [5, 17, 400, 123_456, 1_600_000]) {
      const marks = ticks(-radius, radius);
      expect(marks.length).toBeGreaterThan(2);
      expect(marks.length).toBeLessThanOrEqual(13);
      expect(marks).toContain(0);
    }
    expect(ticks(0, Infinity)).toEqual([]);
  });

  it('adds a decimal approximation only when the point is not whole', () => {
    expect(pointLabel(f('2'), f('1'))).toBe('(2, 1)');
    expect(pointLabel(f('1/3'), f('1'))).toBe('(1/3, 1) ≈ (0.3333, 1)');
  });
});

describe('render', () => {
  it('stacks fractions and keeps a spoken form', () => {
    expect(fractionHtml(f('3'))).toBe('<span class="ll-num">3</span>');
    const html = fractionHtml(f('-3/4'));
    expect(html).toContain('ll-frac__n">3<');
    expect(html).toContain('minus 3 over 4');
    expect(mathHtml('R1 ← (1/2)R1')).toContain('ll-frac__d">2<');
    expect(mathHtml('R1 ← (1/2)R1')).not.toContain('(1/2)');
  });

  it('escapes visitor input', () => {
    expect(escapeHtml('<img src=x onerror="a&b">')).toBe('&lt;img src=x onerror=&quot;a&amp;b&quot;&gt;');
    const html = gridHtml([['"><script>', '1']], true, 'll');
    expect(html).not.toContain('<script>');
    expect(html).toContain('value="&quot;&gt;&lt;script&gt;"');
  });

  it('replays the trace step by step', () => {
    const c = preset('unique');
    const total = c.result.steps.length;
    expect(matrixAt(c, 0)).toBe(c.matrix);
    expect(matrixAt(c, total)).toEqual(c.result.result);
    expect(stepView(c, 0).title).toBe('Start');
    expect(stepView(c, 1).announce).toContain(`Step 1 of ${total}. R1 ← (1/2)R1.`);
    expect(stepView(c, total).explanation).toContain('Reduced row echelon form reached.');
    expect(stepView(c, 2).matrix).toContain('class="ll-pivot"');
    expect(stepView(c, 2).matrix).toContain('data-role="target"');
    expect(stepListHtml(c, 3).match(/data-goto=/g)).toHaveLength(total + 1);
    expect(stepListHtml(c, 3)).toContain('data-goto="3" aria-current="step"');
  });

  it('handles a matrix that needs no operation', () => {
    const identity = computed([['1', '0'], ['0', '1']], false);
    expect(identity.result.steps).toHaveLength(0);
    expect(stepView(identity, 0).explanation).toContain('already in reduced row echelon form');
  });

  it('states the verdict, rank and determinant', () => {
    expect(summaryHtml(preset('unique'))).toContain('Exactly one solution');
    expect(summaryHtml(preset('infinite'))).toContain('Free variables');
    expect(summaryHtml(preset('none'))).toContain('No solution');
    expect(summaryHtml(computed([['1', '2', '3']], false))).toContain('Determinant needs a square matrix');
  });

  it('draws lines only for two unknowns', () => {
    expect(plotHtml(preset('unique'), 0)).toContain('two unknowns');
    const lines = plotHtml(preset('lines'), 0);
    expect(lines.match(/data-line=/g)).toHaveLength(2);
    expect(lines).toContain('The lines meet at (2, 1).');
    expect(plotHtml(computed([['1', '1', '1'], ['1', '1', '2']]), 0)).toContain('share no point');
    expect(plotHtml(computed([['1', '0', '1e12'], ['0', '1', '1']]), 0)).toContain('too far from the origin');
  });
});
