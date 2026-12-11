/**
 * Golden tests for the ASCII-ART-WEB banner port.
 *
 * The expected strings below were produced by running the repository's own Go code
 * (backend.ASCIIArt, commit 6b4fc9e) against the same font files. Trailing spaces are glyph data:
 * do not trim them. Every literal keeps its spaces inside quotes so editors leave them intact.
 */
import { describe, expect, it } from 'vitest';
import {
  BANNER_IDS,
  BANNERS,
  MAX_LENGTH,
  renderBanner,
  type BannerId,
} from '@/worlds/ascii-art-web/banner';

/** Join rows the way PrintLine does: one LF after every printed row. */
const art = (rows: readonly string[]) => `${rows.join('\n')}\n`;

const STANDARD_A = [
  '           ',
  '    /\\     ',
  '   /  \\    ',
  '  / /\\ \\   ',
  ' / ____ \\  ',
  '/_/    \\_\\ ',
  '           ',
  '           ',
] as const;

const SHADOW_A = [
  '         ',
  '  _|_|   ',
  '_|    _| ',
  '_|_|_|_| ',
  '_|    _| ',
  '_|    _| ',
  '         ',
  '         ',
] as const;

const THINKERTOY_A = [
  '      ',
  '  O   ',
  ' / \\  ',
  'o---o ',
  '|   | ',
  'o   o ',
  '      ',
  '      ',
] as const;

const STANDARD_B = [
  ' ____   ',
  '|  _ \\  ',
  '| |_) | ',
  '|  _ <  ',
  '| |_) | ',
  '|____/  ',
  '        ',
  '        ',
] as const;

describe('renderBanner — Go parity', () => {
  it('matches backend/AsciiArt.go for A in every supported banner', () => {
    expect(renderBanner('A', 'standard')).toBe(art(STANDARD_A));
    expect(renderBanner('A', 'shadow')).toBe(art(SHADOW_A));
    expect(renderBanner('A', 'thinkertoy')).toBe(art(THINKERTOY_A));
  });

  it('keeps the standard glyph width when spaces separate characters', () => {
    expect(renderBanner('A A', 'standard')).toBe(
      art([
        '                            ',
        '    /\\               /\\     ',
        '   /  \\             /  \\    ',
        '  / /\\ \\           / /\\ \\   ',
        ' / ____ \\         / ____ \\  ',
        '/_/    \\_\\       /_/    \\_\\ ',
        '                            ',
        '                            ',
      ]),
    );
  });

  it('renders a single space as eight empty six-column rows, like the Go handler', () => {
    expect(renderBanner(' ', 'standard')).toBe(art(Array.from({ length: 8 }, () => '      ')));
  });

  it('renders the last printable glyph, tilde', () => {
    expect(renderBanner('~', 'standard')).toBe(
      art([' /\\/| ', '|/\\/  ', '      ', '      ', '      ', '      ', '      ', '      ']),
    );
  });

  it('separates adjacent non-empty lines with no blank line', () => {
    expect(renderBanner('A\nB', 'standard')).toBe(art([...STANDARD_A, ...STANDARD_B]));
  });

  it('writes one blank line for an empty input line', () => {
    expect(renderBanner('A\n\nB', 'standard')).toBe(art([...STANDARD_A, '', ...STANDARD_B]));
  });

  it('preserves a leading line feed', () => {
    expect(renderBanner('\nA', 'standard')).toBe(art(['', ...STANDARD_A]));
  });

  it('preserves a trailing line feed', () => {
    expect(renderBanner('A\n', 'standard')).toBe(art([...STANDARD_A, '']));
  });

  it('returns an empty string for empty input', () => {
    expect(renderBanner('', 'standard')).toBe('');
  });

  it('normalises CRLF exactly as ASCIIArt does', () => {
    expect(renderBanner('A\r\nB', 'standard')).toBe(renderBanner('A\nB', 'standard'));
  });
});

describe('renderBanner — input rules', () => {
  it('rejects non-ASCII input with a RangeError', () => {
    for (const input of ['café', '🙂', 'naïve']) {
      expect(() => renderBanner(input, 'standard')).toThrow(RangeError);
    }
  });

  it('rejects tabs and control characters', () => {
    for (const input of ['A\tB', 'A\u0000B', 'A\u001fB', 'A\u007fB']) {
      expect(() => renderBanner(input, 'standard')).toThrow(RangeError);
    }
  });

  it('accepts the full printable ASCII range', () => {
    const printable = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)).join('');
    expect(() => renderBanner(printable, 'standard')).not.toThrow();
  });

  it('bounds input at MAX_LENGTH characters', () => {
    expect(() => renderBanner('A'.repeat(MAX_LENGTH), 'standard')).not.toThrow();
    expect(() => renderBanner('A'.repeat(MAX_LENGTH + 1), 'standard')).toThrow(RangeError);
  });

  it('rejects banners the port does not ship', () => {
    expect(() => renderBanner('A', 'bigmoney' as BannerId)).toThrow(RangeError);
    expect(() => renderBanner('A', 'unknown' as BannerId)).toThrow(RangeError);
  });
});

describe('supported banners', () => {
  it('ships exactly the three FIGlet banners', () => {
    expect(BANNER_IDS).toEqual(['standard', 'shadow', 'thinkertoy']);
    expect(BANNERS).toHaveLength(3);
    expect(new Set(BANNER_IDS).size).toBe(BANNER_IDS.length);
  });

  it('documents eight printed rows for each banner', () => {
    for (const banner of BANNERS) {
      expect(banner.rows).toBe(8);
      expect(renderBanner('A', banner.id).replace(/\n$/, '').split('\n')).toHaveLength(8);
    }
  });
});
