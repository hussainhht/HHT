import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARCH_STEPS, DEMO_VIDEO_PATH, PROCURELY_LINKS, RESULTS, STACK } from './data';
import { TECH_ICONS } from './icons';

describe('Procurely page data', () => {
  it('points at the walkthrough video that ships in public/', () => {
    const file = `public${DEMO_VIDEO_PATH}`;
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeGreaterThan(1_000_000);
  });

  it('keeps the implemented request order, with Gemini as the only model step', () => {
    expect(ARCH_STEPS.map((s) => s.id)).toEqual([
      'ui',
      'api',
      'graph',
      'gemini',
      'validation',
      'compiler',
      'mongodb',
      'results',
    ]);
    expect(ARCH_STEPS.filter((s) => s.model).map((s) => s.id)).toEqual(['gemini']);
  });

  it('has a logo for every listed technology and stays within four results', () => {
    for (const name of STACK.flatMap((g) => g.items)) expect(TECH_ICONS[name]).toBeTruthy();
    expect(RESULTS.length).toBeLessThanOrEqual(4);
  });

  it('only links to the public repository', () => {
    for (const url of Object.values(PROCURELY_LINKS)) {
      expect(url.startsWith('https://github.com/hussainhht/Procurely')).toBe(true);
    }
  });
});
