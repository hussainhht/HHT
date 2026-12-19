import { describe, expect, it } from 'vitest';
import { ARCH_STEPS, BENCHMARKS, BUILD_PARTS, EFFORT_PRESETS, GUIDELY_LINKS, RESULTS, STACK } from './data';

describe('Guidely case study data', () => {
  it('keeps verified architecture, effort presets, benchmarks, stack, and results within compact bounds', () => {
    expect(BUILD_PARTS).toHaveLength(3);
    expect(ARCH_STEPS).toHaveLength(8);
    expect(ARCH_STEPS.filter((s) => s.model).map((s) => s.id)).toEqual(['llm']);
    expect(EFFORT_PRESETS.map((p) => p.id)).toEqual(['low', 'medium', 'high', 'x-high']);
    expect(BENCHMARKS).toHaveLength(7);
    expect(BENCHMARKS.find((b) => b.config === 'bge+sparse+bm25')?.at3Pct).toBe(91.7);
    expect(STACK).toHaveLength(4);
    expect(RESULTS).toHaveLength(4);
  });

  it('links only to the public Guidely repository and contains no PII', () => {
    for (const url of Object.values(GUIDELY_LINKS)) {
      expect(url.startsWith('https://github.com/hussainhht/Guidely')).toBe(true);
    }
    const blob = JSON.stringify({ BUILD_PARTS, ARCH_STEPS, EFFORT_PRESETS, BENCHMARKS, STACK, RESULTS });
    expect(blob).not.toMatch(/\+973\s?\d/);
    expect(blob).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });
});
