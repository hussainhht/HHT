/**
 * Editable matrix state for the RREF lab: pure reducers and a cell-string parser.
 * Cells stay strings while editing ("3/4", "-2", "0.5"); they become exact Fractions on parse.
 */
import { Fraction, FractionError } from '@/lib/algorithms/linear';
import { PRESETS, type Preset } from './presets';

export const LIMITS = { minRows: 1, maxRows: 6, minCols: 1, maxCols: 7 } as const;

export interface LabState {
  readonly cells: readonly (readonly string[])[];
  readonly augmented: boolean;
  readonly presetId: string | null;
  /** Current step: 0 is the input matrix, n is the matrix after operation n. */
  readonly step: number;
}

export type LabAction =
  | { readonly type: 'cell'; readonly row: number; readonly col: number; readonly value: string }
  | { readonly type: 'addRow' }
  | { readonly type: 'removeRow' }
  | { readonly type: 'addCol' }
  | { readonly type: 'removeCol' }
  | { readonly type: 'augmented'; readonly value: boolean }
  | { readonly type: 'preset'; readonly id: string }
  | { readonly type: 'step'; readonly to: number; readonly max: number }
  | { readonly type: 'stepBy'; readonly delta: number; readonly max: number };

export function stateFromPreset(preset: Preset): LabState {
  return { cells: preset.cells.map((row) => [...row]), augmented: preset.augmented, presetId: preset.id, step: 0 };
}

export function initialState(presetId = PRESETS[0]?.id): LabState {
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  if (!preset) return { cells: [['0']], augmented: false, presetId: null, step: 0 };
  return stateFromPreset(preset);
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Any edit makes the matrix custom and rewinds the player. */
function edited(state: LabState, cells: readonly (readonly string[])[], augmented = state.augmented): LabState {
  return { cells, augmented, presetId: null, step: 0 };
}

export function labReducer(state: LabState, action: LabAction): LabState {
  const rows = state.cells.length;
  const cols = state.cells[0]?.length ?? 0;
  switch (action.type) {
    case 'cell': {
      if (state.cells[action.row]?.[action.col] === undefined) return state;
      if (state.cells[action.row]?.[action.col] === action.value) return state;
      return edited(
        state,
        state.cells.map((r, i) => (i === action.row ? r.map((c, j) => (j === action.col ? action.value : c)) : r)),
      );
    }
    case 'addRow':
      if (rows >= LIMITS.maxRows) return state;
      return edited(state, [...state.cells, Array.from({ length: cols }, () => '0')]);
    case 'removeRow':
      if (rows <= LIMITS.minRows) return state;
      return edited(state, state.cells.slice(0, -1));
    case 'addCol':
      if (cols >= LIMITS.maxCols) return state;
      /* In an augmented matrix the new column is a variable, so it goes before b. */
      return edited(
        state,
        state.cells.map((r) => (state.augmented ? [...r.slice(0, -1), '0', ...r.slice(-1)] : [...r, '0'])),
      );
    case 'removeCol': {
      const minimum = state.augmented ? Math.max(LIMITS.minCols, 2) : LIMITS.minCols;
      if (cols <= minimum) return state;
      return edited(
        state,
        state.cells.map((r) => (state.augmented ? [...r.slice(0, -2), ...r.slice(-1)] : r.slice(0, -1))),
      );
    }
    case 'augmented': {
      if (action.value === state.augmented) return state;
      if (action.value && cols < 2) return state;
      return edited(state, state.cells, action.value);
    }
    case 'preset': {
      const preset = PRESETS.find((p) => p.id === action.id);
      return preset ? stateFromPreset(preset) : state;
    }
    case 'step':
      return { ...state, step: clamp(action.to, 0, action.max) };
    case 'stepBy':
      return { ...state, step: clamp(state.step + action.delta, 0, action.max) };
  }
}

export interface CellError {
  readonly row: number;
  readonly col: number;
  readonly message: string;
}

export type ParseOutcome =
  | { readonly ok: true; readonly matrix: Fraction[][] }
  | { readonly ok: false; readonly errors: readonly CellError[] };

/** Parse every cell, collecting all errors (not just the first). */
export function parseCells(cells: readonly (readonly string[])[]): ParseOutcome {
  const errors: CellError[] = [];
  const matrix: Fraction[][] = cells.map((row, i) =>
    row.map((cell, j) => {
      try {
        return Fraction.from(cell);
      } catch (error) {
        const message = error instanceof FractionError ? error.message : 'Not a number.';
        errors.push({ row: i, col: j, message });
        return Fraction.ZERO;
      }
    }),
  );
  return errors.length ? { ok: false, errors } : { ok: true, matrix };
}

/**
 * Text that is only unfinished, such as a lone sign or `3/`. The lab waits for the field to lose
 * focus before complaining about it.
 */
export function isIncomplete(value: string): boolean {
  const text = value.replace(/\s+/g, '');
  return text === '' || /^[+\-−]?\.?$/.test(text) || text.endsWith('/') || /\/[+\-−]?\.?$/.test(text);
}

/** One-line description for the error summary. */
export function describeError(e: CellError): string {
  return `Row ${e.row + 1}, column ${e.col + 1}: ${e.message}`;
}
