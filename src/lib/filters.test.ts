import { describe, expect, it } from 'vitest';
import {
  activeCount,
  buildDimensions,
  clearAll,
  decodeFacet,
  encodeFacet,
  matches,
  parseQuery,
  slugValue,
  toggle,
  toQuery,
  type Facets,
} from './filters';

const items: Facets[] = [
  { tech: ['Go', 'Next.js', 'Three.js'], team: 'team', demo: true },
  { tech: ['Rust'], team: 'solo', demo: false },
  { tech: ['Go'], team: 'solo', demo: false },
];
const dims = buildDimensions(items, [
  { key: 'tech', label: 'Technology' },
  { key: 'team', label: 'Team', labels: { solo: 'Solo' } },
  { key: 'demo', label: 'Live demo' },
]);

describe('slugValue', () => {
  it('slugs technology names', () => {
    expect(slugValue('Next.js')).toBe('next-js');
    expect(slugValue('C++')).toBe('cplusplus');
    expect(slugValue('C#')).toBe('csharp');
    expect(slugValue('  Three.js ')).toBe('three-js');
  });
});

describe('buildDimensions', () => {
  it('counts and sorts values', () => {
    const tech = dims.find((d) => d.key === 'tech')!;
    expect(tech.values[0]).toEqual({ value: 'go', label: 'Go', count: 2 });
    expect(tech.values.map((v) => v.value)).toContain('three-js');
    expect(dims.find((d) => d.key === 'team')!.values.find((v) => v.value === 'solo')!.label).toBe('Solo');
    expect(dims.find((d) => d.key === 'demo')!.values.map((v) => v.value).sort()).toEqual(['no', 'yes']);
  });
});

describe('query sync', () => {
  it('round-trips state through the URL', () => {
    let s = parseQuery('', dims);
    s = toggle(s, 'tech', 'rust');
    s = toggle(s, 'tech', 'go');
    s = toggle(s, 'team', 'solo');
    const q = toQuery(s, dims);
    expect(q).toBe('?tech=go,rust&team=solo');
    expect(parseQuery(q, dims)).toEqual(s);
  });
  it('drops unknown keys and values', () => {
    expect(parseQuery('?tech=go,cobol&evil=1&tech=rust', dims)).toEqual({ tech: ['go', 'rust'], team: [], demo: [] });
  });
  it('empty state → empty query', () => {
    expect(toQuery(parseQuery('', dims), dims)).toBe('');
  });
});

describe('matches', () => {
  it('OR within a dimension, AND across', () => {
    const s = { tech: ['go', 'rust'], team: ['solo'], demo: [] };
    expect(items.map((i) => matches(i, s))).toEqual([false, true, true]);
    expect(items.map((i) => matches(i, { tech: [], team: [], demo: ['yes'] }))).toEqual([true, false, false]);
  });
  it('empty selection matches everything', () => {
    expect(items.every((i) => matches(i, clearAll({ tech: ['go'] })))).toBe(true);
  });
});

describe('helpers', () => {
  it('toggle twice is identity and counts', () => {
    const s = toggle(toggle({ tech: [] }, 'tech', 'go'), 'tech', 'go');
    expect(s).toEqual({ tech: [] });
    expect(activeCount({ a: ['1', '2'], b: ['3'] })).toBe(3);
  });
  it('encodes facets for data attributes', () => {
    expect(encodeFacet(['Go', 'Next.js'])).toBe('go next-js');
    expect(encodeFacet(true)).toBe('yes');
    expect(decodeFacet(' go  next-js ')).toEqual(['go', 'next-js']);
  });
});

import { facetCounts, matchesSearch, normalizeText, parseSearch, searchTokens, toQueryWithSearch, type FilterDimension } from './filters';

describe('search', () => {
  it('normalises case, accents and whitespace', () => {
    expect(normalizeText('  Résumé   Builder ')).toBe('resume builder');
    expect(searchTokens(' Real  TIME ')).toEqual(['real', 'time']);
  });

  it('requires every token, empty query matches everything', () => {
    const hay = normalizeText('Real-Time Forum websockets go sqlite');
    expect(matchesSearch(hay, searchTokens('forum go'))).toBe(true);
    expect(matchesSearch(hay, searchTokens('forum rust'))).toBe(false);
    expect(matchesSearch(hay, [])).toBe(true);
  });

  it('round-trips q alongside facet params', () => {
    const dims: FilterDimension[] = [{ key: 'language', label: 'Language', values: [{ value: 'go', label: 'Go' }] }];
    expect(toQueryWithSearch({ language: ['go'] }, dims, ' real time ')).toBe('?language=go&q=real+time');
    expect(toQueryWithSearch({ language: [] }, dims, '')).toBe('');
    expect(toQueryWithSearch({ language: [] }, dims, 'c#')).toBe('?q=c%23');
    expect(parseSearch('?language=go&q=real+time')).toBe('real time');
    expect(parseSearch('')).toBe('');
  });
});

describe('facetCounts', () => {
  const dims: FilterDimension[] = [
    { key: 'lang', label: 'Language', values: [{ value: 'go', label: 'Go' }, { value: 'rust', label: 'Rust' }] },
    { key: 'team', label: 'Team', values: [{ value: 'solo', label: 'Solo' }, { value: 'team', label: 'Team' }] },
  ];
  const items = [
    { facets: { lang: ['go'], team: ['team'] }, text: 'forum' },
    { facets: { lang: ['go'], team: ['solo'] }, text: 'tetris' },
    { facets: { lang: ['rust'], team: ['solo'] }, text: 'solver' },
  ];

  it('counts every value with no selection', () => {
    expect(facetCounts(items, { lang: [], team: [] }, dims, [])).toEqual({
      lang: { go: 2, rust: 1 },
      team: { solo: 2, team: 1 },
    });
  });

  it('ignores a dimension’s own selection (OR within) but applies the others (AND across)', () => {
    const c = facetCounts(items, { lang: ['go'], team: ['solo'] }, dims, []);
    expect(c.lang).toEqual({ go: 1, rust: 1 });
    expect(c.team).toEqual({ solo: 1, team: 1 });
  });

  it('applies the search tokens', () => {
    expect(facetCounts(items, { lang: [], team: [] }, dims, ['solver']).lang).toEqual({ go: 0, rust: 1 });
  });
});
