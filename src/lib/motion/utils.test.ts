import { describe, expect, it } from 'vitest';
import { formatCount, parseCountTarget, parseDelay, parseRevealKind } from './utils';

describe('parseRevealKind', () => {
  it('accepts known kinds and defaults empty to fade', () => {
    expect(parseRevealKind('fade')).toBe('fade');
    expect(parseRevealKind('LINES')).toBe('lines');
    expect(parseRevealKind(' draft ')).toBe('draft');
    expect(parseRevealKind('')).toBe('fade');
    expect(parseRevealKind(null)).toBe('fade');
  });
  it('rejects unknown kinds', () => {
    expect(parseRevealKind('bounce')).toBeNull();
  });
});

describe('parseCountTarget', () => {
  it('parses integers, decimals, separators and affixes', () => {
    expect(parseCountTarget('42')).toEqual({ value: 42, decimals: 0, prefix: '', suffix: '', grouping: false });
    expect(parseCountTarget('3.50')).toEqual({ value: 3.5, decimals: 2, prefix: '', suffix: '', grouping: false });
    expect(parseCountTarget('1,200')).toEqual({ value: 1200, decimals: 0, prefix: '', suffix: '', grouping: true });
    expect(parseCountTarget('+120%')).toEqual({ value: 120, decimals: 0, prefix: '+', suffix: '%', grouping: false });
    expect(parseCountTarget('26×')).toEqual({ value: 26, decimals: 0, prefix: '', suffix: '×', grouping: false });
  });
  it('honours explicit decimals', () => {
    expect(parseCountTarget('7', '1')?.decimals).toBe(1);
    expect(parseCountTarget('7', '99')?.decimals).toBe(0);
  });
  it('returns null without a number', () => {
    expect(parseCountTarget('n/a')).toBeNull();
    expect(parseCountTarget(undefined)).toBeNull();
  });
});

describe('formatCount', () => {
  it('formats with target affixes and decimals', () => {
    const t = parseCountTarget('+1,200 ms')!;
    expect(formatCount(1200, t)).toBe('+1,200 ms');
    expect(formatCount(600.4, t)).toBe('+600 ms');
    expect(formatCount(1.234, parseCountTarget('3.50')!)).toBe('1.23');
    expect(formatCount(2026, parseCountTarget('2026')!)).toBe('2026');
  });
});

describe('parseDelay', () => {
  it('clamps', () => {
    expect(parseDelay('0.2')).toBe(0.2);
    expect(parseDelay('-1')).toBe(0);
    expect(parseDelay('x')).toBe(0);
    expect(parseDelay('9')).toBe(2);
  });
});
