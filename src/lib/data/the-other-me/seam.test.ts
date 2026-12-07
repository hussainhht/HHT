import { describe, expect, it } from 'vitest';
import {
  OM_CAUSALITY_LINKS,
  OM_FUTURE_PALETTE,
  OM_PAST_PALETTE,
  blendHex,
  clampPercent,
  computeSeamBlend,
  formatSeamAriaText,
  parseHexColor,
} from './seam';

describe('the-other-me seam blend helpers', () => {
  it('clamps seam percentages to integer 0..100 and falls back on non-finite', () => {
    expect(clampPercent(-12)).toBe(0);
    expect(clampPercent(145)).toBe(100);
    expect(clampPercent(59.6)).toBe(60);
    expect(clampPercent(Number.NaN)).toBe(60);
  });

  it('parses valid 6-digit hex colors and rejects malformed values', () => {
    expect(parseHexColor('#E4BF7F')).toEqual([0xe4, 0xbf, 0x7f]);
    expect(parseHexColor('86c9d1')).toEqual([0x86, 0xc9, 0xd1]);
    expect(() => parseHexColor('#123')).toThrow();
  });

  it('returns exact Past or Future endpoint colors at 100% and 0%', () => {
    expect(blendHex(OM_PAST_PALETTE.accent, OM_FUTURE_PALETTE.accent, 100)).toBe('#E4BF7F');
    expect(blendHex(OM_PAST_PALETTE.accent, OM_FUTURE_PALETTE.accent, 0)).toBe('#86C9D1');

    // Midpoint between #000000 and #FFFFFF is #808080 (127.5 rounded to 128)
    expect(blendHex('#FFFFFF', '#000000', 50)).toBe('#808080');
  });

  it('computes blended theme tokens and aria-valuetext matching the seam', () => {
    expect(formatSeamAriaText(60)).toBe('Past 60% · Future 40%');

    const s60 = computeSeamBlend(60);
    expect(s60.pastPercent).toBe(60);
    expect(s60.futurePercent).toBe(40);
    expect(s60.dominant).toBe('past');
    expect(s60.ariaValueText).toBe('Past 60% · Future 40%');
    expect(s60.colors.accent).toMatch(/^#[0-9A-F]{6}$/);

    const s20 = computeSeamBlend(20);
    expect(s20.dominant).toBe('future');
    expect(s20.ariaValueText).toBe('Past 20% · Future 80%');

    const s50 = computeSeamBlend(50);
    expect(s50.dominant).toBe('balanced');
  });

  it('exposes verified causality links from the research document', () => {
    expect(OM_CAUSALITY_LINKS.length).toBeGreaterThanOrEqual(3);
    expect(OM_CAUSALITY_LINKS.some((l) => l.stateRule.includes('67'))).toBe(true);
    expect(OM_CAUSALITY_LINKS.some((l) => l.stateRule.includes('150 s'))).toBe(true);
  });
});
