/**
 * Lem-in 3D world data: route palette and fixture presets.
 *
 * Colours come from the live playground (`origin/livedemo:web/src/styles.css`,
 * research §9). Presets are the upstream map fixtures, imported read-only so
 * the simulator and the golden tests share one copy of the input text.
 */
import type { SearchBudget } from '@/lib/algorithms/lemin';
import example00 from '@/lib/algorithms/lemin/fixtures/example00.json';
import example01 from '@/lib/algorithms/lemin/fixtures/example01.json';
import example02 from '@/lib/algorithms/lemin/fixtures/example02.json';
import example04 from '@/lib/algorithms/lemin/fixtures/example04.json';
import example05 from '@/lib/algorithms/lemin/fixtures/example05.json';

/** Six route tints of the live demo, in order. */
export const LM_ROUTE_HUES = [
  '#62DEC2',
  '#E9B666',
  '#AA98F0',
  '#74B9F4',
  '#EF8FAB',
  '#B4D77D',
] as const;

export function routeHue(index: number): string {
  const hue = LM_ROUTE_HUES[index % LM_ROUTE_HUES.length];
  return hue ?? LM_ROUTE_HUES[0];
}

/** Caps for the interactive solver, mirroring the browser build's search caps. */
export const LM_SEARCH_BUDGET: Required<SearchBudget> = {
  maxPaths: 8_000,
  maxCandidatePaths: 256,
  maxExpansions: 120_000,
};

export interface LeminPreset {
  readonly id: string;
  readonly label: string;
  readonly file: string;
  readonly map: string;
  readonly ants: number;
  readonly turns: number;
}

/**
 * Five readable upstream maps. `turns` is the canonical output length of the
 * Go binary (see `.project-memory/HANDOFFS/OC3.md`), not a computed guess.
 */
export const LM_PRESETS: readonly LeminPreset[] = [
  {
    id: 'example05',
    label: 'Grand grid',
    file: example05.file,
    map: example05.map,
    ants: example05.antCount,
    turns: example05.turns,
  },
  {
    id: 'example01',
    label: 'Three branches',
    file: example01.file,
    map: example01.map,
    ants: example01.antCount,
    turns: example01.turns,
  },
  {
    id: 'example04',
    label: 'Named mesh',
    file: example04.file,
    map: example04.map,
    ants: example04.antCount,
    turns: example04.turns,
  },
  {
    id: 'example02',
    label: 'Direct shortcut',
    file: example02.file,
    map: example02.map,
    ants: example02.antCount,
    turns: example02.turns,
  },
  {
    id: 'example00',
    label: 'Single corridor',
    file: example00.file,
    map: example00.map,
    ants: example00.antCount,
    turns: example00.turns,
  },
];

export const LM_DEFAULT_PRESET = LM_PRESETS[0]!;
