/**
 * HTML renderers for the RREF lab. Pure strings, no DOM: Astro uses them to draw the first state
 * at build time (so the lab is readable before, and without, JavaScript) and the custom element
 * reuses them in the browser. Anything that can carry visitor input goes through `escapeHtml`.
 */
import { rrefSteps, type Fraction, type RrefResult } from '@/lib/algorithms/linear';
import { fractionParts, formatFraction, rowName, speakFraction, variableName } from './format';
import { LIMITS, parseCells, type CellError } from './matrix';
import { clipLine, linesFromSystem, plotBounds, pointLabel, ticks, toSvg, type Pt } from './plot';
import {
  CLASSIFICATION_LABEL,
  determinantInfo,
  highlightFor,
  operationExplanation,
  operationNotation,
  operationTitle,
  rowRole,
  solutionLines,
  type DeterminantInfo,
  type StepHighlight,
} from './solution';

export interface Computation {
  readonly matrix: Fraction[][];
  readonly augmented: boolean;
  /** Unknowns when augmented, otherwise the column count. */
  readonly variables: number;
  readonly result: RrefResult;
  readonly det: DeterminantInfo;
}

export type ComputeOutcome =
  | { readonly ok: true; readonly value: Computation }
  | { readonly ok: false; readonly errors: readonly CellError[] };

export function compute(cells: readonly (readonly string[])[], augmented: boolean): ComputeOutcome {
  const parsed = parseCells(cells);
  if (!parsed.ok) return parsed;
  const matrix = parsed.matrix;
  const cols = matrix[0]?.length ?? 0;
  return {
    ok: true,
    value: {
      matrix,
      augmented,
      variables: augmented ? cols - 1 : cols,
      result: rrefSteps(matrix, { augmented }),
      det: determinantInfo(matrix, augmented),
    },
  };
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function stacked(num: string, den: string, spoken: string): string {
  return (
    `<span class="ll-frac" aria-hidden="true"><span class="ll-frac__n">${num}</span>` +
    `<span class="ll-frac__d">${den}</span></span><span class="visually-hidden">${spoken}</span>`
  );
}

/** One exact value, with a stacked fraction bar and a spoken form for screen readers. */
export function fractionHtml(value: Fraction): string {
  const p = fractionParts(value);
  if (p.den === null) return `<span class="ll-num">${p.sign}${p.num}</span>`;
  const sign = p.sign ? `<span class="ll-frac__sign" aria-hidden="true">${p.sign}</span>` : '';
  return `<span class="ll-num">${sign}${stacked(p.num, p.den, speakFraction(value))}</span>`;
}

/** Stack every `a/b` (or `(a/b)`) found in an operation, equation or solution line. */
export function mathHtml(text: string): string {
  return escapeHtml(text).replace(
    /\((\d+)\/(\d+)\)|(\d+)\/(\d+)/g,
    (_match, a?: string, b?: string, c?: string, d?: string) => {
      const num = a ?? c ?? '';
      const den = b ?? d ?? '';
      return stacked(num, den, `${num} over ${den}`);
    },
  );
}

export function columnName(col: number, cols: number, augmented: boolean): string {
  return augmented && col === cols - 1 ? 'b' : variableName(col + 1);
}

/* ───────────────────────── Editable grid ───────────────────────── */

export function gridHtml(cells: readonly (readonly string[])[], augmented: boolean, idPrefix: string): string {
  const cols = cells[0]?.length ?? 0;
  const head = Array.from({ length: cols }, (_, j) => {
    const aug = augmented && j === cols - 1 ? ' class="ll-aug"' : '';
    return `<th scope="col"${aug}>${columnName(j, cols, augmented)}</th>`;
  }).join('');
  const body = cells
    .map((row, i) => {
      const inputs = row
        .map((value, j) => {
          const aug = augmented && j === cols - 1 ? ' class="ll-aug"' : '';
          const name = `Row ${i + 1}, ${augmented && j === cols - 1 ? 'constant b' : `column ${j + 1}`}`;
          return (
            `<td${aug}><input class="ll-cell" type="text" inputmode="text" autocomplete="off" spellcheck="false" ` +
            `maxlength="40" size="4" id="${idPrefix}-${i}-${j}" data-row="${i}" data-col="${j}" ` +
            `aria-label="${name}" value="${escapeHtml(value)}"></td>`
          );
        })
        .join('');
      return `<tr><th scope="row">${rowName(i)}</th>${inputs}</tr>`;
    })
    .join('');
  return (
    `<table class="ll-grid"><caption class="visually-hidden">Matrix entries, ${cells.length} rows by ${cols} columns` +
    `${augmented ? ', last column is the right-hand side' : ''}</caption>` +
    `<thead><tr><th scope="col"><span class="visually-hidden">Row</span></th>${head}</tr></thead><tbody>${body}</tbody></table>`
  );
}

export function sizeLabel(cells: readonly (readonly string[])[]): { rows: string; cols: string } {
  const rows = cells.length;
  const cols = cells[0]?.length ?? 0;
  return { rows: `${rows} of ${LIMITS.maxRows}`, cols: `${cols} of ${LIMITS.maxCols}` };
}

/* ───────────────────────── Read-only matrix ───────────────────────── */

export interface MatrixOptions {
  readonly augmented: boolean;
  readonly highlight?: StepHighlight | null;
  readonly caption: string;
}

const ROLE_LABEL = { target: 'target', source: 'source' } as const;

export function matrixHtml(matrix: readonly (readonly Fraction[])[], options: MatrixOptions): string {
  const { augmented, highlight = null, caption } = options;
  const cols = matrix[0]?.length ?? 0;
  const head = Array.from({ length: cols }, (_, j) => {
    const aug = augmented && j === cols - 1 ? ' class="ll-aug"' : '';
    return `<th scope="col"${aug}>${columnName(j, cols, augmented)}</th>`;
  }).join('');
  const body = matrix
    .map((row, i) => {
      const role = rowRole(highlight, i);
      const tag = role === 'target' || role === 'source' ? `<span class="ll-role">${ROLE_LABEL[role]}</span>` : '';
      const cells = row
        .map((value, j) => {
          const isPivot = highlight?.pivot[0] === i && highlight.pivot[1] === j;
          const classes = [augmented && j === cols - 1 ? 'll-aug' : '', isPivot ? 'll-pivot' : ''].filter(Boolean);
          const attr = classes.length ? ` class="${classes.join(' ')}"` : '';
          return `<td${attr}>${fractionHtml(value)}${isPivot ? '<span class="visually-hidden">, pivot</span>' : ''}</td>`;
        })
        .join('');
      return `<tr data-role="${role}"><th scope="row"><span class="ll-rowname">${rowName(i)}</span>${tag}</th>${cells}</tr>`;
    })
    .join('');
  return (
    `<table class="ll-matrix"><caption class="visually-hidden">${escapeHtml(caption)}</caption>` +
    `<thead><tr><th scope="col"><span class="visually-hidden">Row</span></th>${head}</tr></thead><tbody>${body}</tbody></table>`
  );
}

/* ───────────────────────── One step of the trace ───────────────────────── */

export interface StepView {
  readonly title: string;
  /** HTML: the operation in row notation. */
  readonly notation: string;
  readonly explanation: string;
  /** HTML: the matrix after this step. */
  readonly matrix: string;
  /** Plain sentence for the live region. */
  readonly announce: string;
}

export function matrixAt(c: Computation, step: number): Fraction[][] {
  return step <= 0 ? c.matrix : (c.result.steps[step - 1]?.matrix ?? c.result.result);
}

export function stepView(c: Computation, step: number): StepView {
  const total = c.result.steps.length;
  const current = step > 0 ? c.result.steps[step - 1] : undefined;
  const caption = current ? `Matrix after operation ${step} of ${total}` : 'Matrix as entered';
  const matrix = matrixHtml(matrixAt(c, step), {
    augmented: c.augmented,
    highlight: current ? highlightFor(current) : null,
    caption,
  });
  if (!current) {
    const explanation =
      total === 0
        ? 'This matrix is already in reduced row echelon form, so no row operation is needed.'
        : `${total} row ${total === 1 ? 'operation takes' : 'operations take'} this matrix to reduced row echelon form. Step forward to apply the first one.`;
    return {
      title: 'Start',
      notation: 'Matrix as entered',
      explanation,
      matrix,
      announce: `Start of ${total} steps. Matrix as entered.`,
    };
  }
  const notation = operationNotation(current);
  const done = step === total ? ' Reduced row echelon form reached.' : '';
  return {
    title: operationTitle(current),
    notation: mathHtml(notation),
    explanation: operationExplanation(current) + done,
    matrix,
    announce: `Step ${step} of ${total}. ${notation}.${done}`,
  };
}

export function stepListHtml(c: Computation, step: number): string {
  const items = ['Matrix as entered', ...c.result.steps.map(operationNotation)];
  return items
    .map((text, i) => {
      const current = i === step ? ' aria-current="step"' : '';
      return (
        `<li><button type="button" class="ll-trace__btn" data-goto="${i}"${current}>` +
        `<span class="ll-trace__n">${i}</span> <span class="ll-trace__op">${mathHtml(text)}</span></button></li>`
      );
    })
    .join('');
}

/* ───────────────────────── Conclusions ───────────────────────── */

export function summaryHtml(c: Computation): string {
  const { result, det, variables } = c;
  const solution = result.solution;
  const parts: string[] = [];

  if (solution) {
    parts.push(
      `<p class="ll-verdict" data-kind="${solution.kind}">${CLASSIFICATION_LABEL[solution.kind]}</p>`,
    );
    if (solution.kind === 'none') {
      const row = result.result.find((r) => r.slice(0, variables).every((v) => v.isZero()) && !r[variables]?.isZero());
      const rhs = row?.[variables];
      parts.push(
        `<p class="ll-values__why">A reduced row reads <span class="ll-math">${rhs ? mathHtml(`0 = ${formatFraction(rhs)}`) : '0 = 1'}</span>, which no choice of unknowns satisfies.</p>`,
      );
    } else {
      const lines = solutionLines(result, variables)
        .map((line) => `<li class="ll-math">${mathHtml(line)}</li>`)
        .join('');
      parts.push(`<ul class="ll-values" aria-label="Solution">${lines}</ul>`);
    }
  } else {
    parts.push('<p class="ll-verdict" data-kind="matrix">Reduced row echelon form</p>');
    parts.push('<p class="ll-values__why">Turn on “Augmented” to read the last column as the right-hand side.</p>');
  }

  const pivots = result.pivotColumns.length
    ? result.pivotColumns.map((col) => col + 1).join(', ')
    : 'none';
  const free = solution?.freeVariables?.map((v) => variableName(v + 1)).join(', ');
  const facts: [string, string][] = [
    ['Rank', String(result.rank)],
    ['Pivot columns', pivots],
    ...(solution?.kind === 'infinite' && free ? ([['Free variables', free]] as [string, string][]) : []),
    ['Determinant', det.value ? mathHtml(formatFraction(det.value)) : '—'],
  ];
  parts.push(
    `<dl class="ll-facts">${facts
      .map(([k, v]) => `<div><dt>${k}</dt><dd data-fact="${k.toLowerCase().replace(/ /g, '-')}">${v}</dd></div>`)
      .join('')}</dl>`,
  );
  const note = det.value ? det.note : det.note.replace(/^Needs/, 'needs');
  parts.push(`<p class="ll-det-note">Determinant ${escapeHtml(note)}</p>`);
  return parts.join('');
}

/* ───────────────────────── Two-unknown plot ───────────────────────── */

const SIZE = { width: 360, height: 360 } as const;
export const ROW_STYLE = [
  { color: '#1f4fb2', dash: '' },
  { color: '#6a46c0', dash: '9 5' },
  { color: '#0a6f78', dash: '2 5' },
  { color: '#a4480f', dash: '12 4 2 4' },
  { color: '#9b1c52', dash: '5 3' },
  { color: '#3d5a1e', dash: '1 3' },
] as const;

const f1 = (n: number): string => n.toFixed(1);

/**
 * Lines of the matrix at the current step. The window is set by the solution, so it stays put while
 * stepping: the lines turn, the meeting point does not.
 */
export function plotHtml(c: Computation, step: number): string {
  if (!c.augmented || c.variables !== 2) {
    return (
      '<p class="ll-plot__empty">The plot draws systems with two unknowns (three columns, augmented). ' +
      'Try the “Two lines” preset.</p>'
    );
  }
  const solution = c.result.solution;
  const x = solution?.values?.[0];
  const y = solution?.values?.[1];
  const meet = solution?.kind === 'unique' && x && y ? { x: x.toNumber(), y: y.toNumber() } : null;
  if (meet && (!Number.isFinite(meet.x) || !Number.isFinite(meet.y) || Math.max(Math.abs(meet.x), Math.abs(meet.y)) > 1e6)) {
    return '<p class="ll-plot__empty">The solution is too far from the origin to draw. The exact values are listed above.</p>';
  }
  const bounds = plotBounds(meet);
  const at = (p: Pt): Pt => toSvg(p, bounds, SIZE);
  const origin = at({ x: 0, y: 0 });

  const grid = ticks(bounds.xMin, bounds.xMax)
    .map((v) => {
      const px = at({ x: v, y: 0 }).x;
      const py = at({ x: 0, y: v }).y;
      /* No label on the frame itself, where it would be cut in half. */
      const label =
        v === 0 || Math.abs(v) >= bounds.xMax
          ? ''
          : `<text x="${f1(px)}" y="${f1(origin.y + 13)}" text-anchor="middle">${v}</text>` +
            `<text x="${f1(origin.x - 5)}" y="${f1(py + 3.5)}" text-anchor="end">${v}</text>`;
      return (
        `<line class="ll-plot__grid" x1="${f1(px)}" y1="0" x2="${f1(px)}" y2="${SIZE.height}"/>` +
        `<line class="ll-plot__grid" x1="0" y1="${f1(py)}" x2="${SIZE.width}" y2="${f1(py)}"/>${label}`
      );
    })
    .join('');

  const lines = linesFromSystem(matrixAt(c, step));
  const drawn = lines
    .map((line) => {
      const ends = clipLine(line, bounds);
      if (!ends) return '';
      const style = ROW_STYLE[line.row % ROW_STYLE.length] ?? ROW_STYLE[0];
      const [p, q] = ends.map(at) as [Pt, Pt];
      return (
        `<line data-line="${line.row}" x1="${f1(p.x)}" y1="${f1(p.y)}" x2="${f1(q.x)}" y2="${f1(q.y)}" ` +
        `stroke="${style.color}" stroke-width="2.5"${style.dash ? ` stroke-dasharray="${style.dash}"` : ''}/>`
      );
    })
    .join('');

  let marker = '';
  let verdict = '';
  if (meet && x && y) {
    const p = at(meet);
    marker = `<circle class="ll-plot__point" cx="${f1(p.x)}" cy="${f1(p.y)}" r="6"/>`;
    verdict = `The lines meet at ${pointLabel(x, y)}.`;
  } else if (solution?.kind === 'none') {
    verdict = 'The equations share no point.';
  } else {
    verdict = 'The equations share a whole line of points, or more.';
  }

  const legend = lines
    .map((line) => {
      const style = ROW_STYLE[line.row % ROW_STYLE.length] ?? ROW_STYLE[0];
      return (
        `<li><svg width="26" height="8" aria-hidden="true"><line x1="1" y1="4" x2="25" y2="4" stroke="${style.color}" ` +
        `stroke-width="3"${style.dash ? ` stroke-dasharray="${style.dash}"` : ''}/></svg>` +
        `<span class="ll-plot__row">${rowName(line.row)}</span> <span class="ll-math">${mathHtml(line.label)}</span></li>`
      );
    })
    .join('');

  const label = `${lines.map((l) => `${rowName(l.row)}: ${l.label}`).join('; ')}. ${verdict}`;
  return (
    `<svg class="ll-plot__svg" viewBox="0 0 ${SIZE.width} ${SIZE.height}" role="img" aria-label="${escapeHtml(label)}">` +
    `<g class="ll-plot__ticks">${grid}</g>` +
    `<line class="ll-plot__axis" x1="0" y1="${f1(origin.y)}" x2="${SIZE.width}" y2="${f1(origin.y)}"/>` +
    `<line class="ll-plot__axis" x1="${f1(origin.x)}" y1="0" x2="${f1(origin.x)}" y2="${SIZE.height}"/>` +
    `<text class="ll-plot__name" x="${SIZE.width - 6}" y="${f1(origin.y - 7)}" text-anchor="end">${variableName(1)}</text>` +
    `<text class="ll-plot__name" x="${f1(origin.x + 7)}" y="13">${variableName(2)}</text>` +
    `${drawn}${marker}</svg>` +
    `<p class="ll-plot__verdict">${escapeHtml(verdict)}</p>` +
    `<ul class="ll-plot__legend">${legend}</ul>`
  );
}
