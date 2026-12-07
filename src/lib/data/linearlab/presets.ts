/** Preset matrices for the RREF lab. Cells are strings, exactly as a visitor would type them. */

export interface Preset {
  readonly id: string;
  readonly label: string;
  readonly blurb: string;
  readonly augmented: boolean;
  readonly cells: readonly (readonly string[])[];
}

export const PRESETS: readonly Preset[] = [
  {
    id: 'unique',
    label: 'Unique 3×4',
    blurb: 'Three equations, three unknowns, one answer.',
    augmented: true,
    cells: [
      ['2', '1', '-1', '8'],
      ['-3', '-1', '2', '-11'],
      ['-2', '1', '2', '-3'],
    ],
  },
  {
    id: 'infinite',
    label: 'Infinite',
    blurb: 'The third equation is the sum of the first two, so one unknown stays free.',
    augmented: true,
    cells: [
      ['1', '1', '1', '6'],
      ['2', '-1', '1', '3'],
      ['3', '0', '2', '9'],
    ],
  },
  {
    id: 'none',
    label: 'Inconsistent',
    blurb: 'Two equations contradict each other: 3 = 4.',
    augmented: true,
    cells: [
      ['1', '1', '1', '3'],
      ['1', '1', '1', '4'],
      ['1', '-1', '2', '1'],
    ],
  },
  {
    id: 'fractions',
    label: 'Fractional pivots',
    blurb: 'Every pivot is scaled by a reciprocal, so the entries stay exact fractions.',
    augmented: true,
    cells: [
      ['2', '3', '-1', '1'],
      ['4', '1', '2', '3'],
      ['1', '-2', '5', '0'],
    ],
  },
  {
    id: 'lines',
    label: 'Two lines',
    blurb: 'Two unknowns: the plot shows both lines and where they meet.',
    augmented: true,
    cells: [
      ['1/2', '1', '2'],
      ['1', '-1', '1'],
    ],
  },
];
