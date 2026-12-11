/**
 * The eight-row banner renderer, ported from the project's Go source.
 *
 * Reference: backend/AsciiArt.go and backend/PrintLine.go at 6b4fc9e.
 * The Go code splits the font file on LF, treats every printable ASCII glyph as a nine-line
 * block starting at line 1, but prints only the first eight rows. Blank input lines emit one LF.
 * This module is intentionally DOM-free so the same code runs in the build and in the unit tests.
 */
import shadow from './glyphs/shadow.txt?raw';
import standard from './glyphs/standard.txt?raw';
import thinkertoy from './glyphs/thinkertoy.txt?raw';

export interface BannerInfo {
  readonly id: string;
  readonly label: string;
  readonly credit: string;
  readonly rows: number;
}

export const BANNERS = [
  { id: 'standard', label: 'Standard', credit: 'Glenn Chappell & Ian Chai', rows: 8 },
  { id: 'shadow', label: 'Shadow', credit: 'Glenn Chappell', rows: 8 },
  { id: 'thinkertoy', label: 'Thinkertoy', credit: 'FIGlet font', rows: 8 },
] as const satisfies readonly BannerInfo[];

export type BannerId = (typeof BANNERS)[number]['id'];

export const BANNER_IDS: readonly BannerId[] = BANNERS.map((banner) => banner.id);

export const DEFAULT_BANNER: BannerId = 'standard';
export const DEFAULT_TEXT = 'Hello!';
export const MAX_LENGTH = 1000;

const FIRST_PRINTABLE = 32;
const ROWS_PER_GLYPH = 8;
/** Each glyph occupies nine lines in the font file; the first line is blank. */
const FILE_STRIDE = 9;
const CONTROL_OR_NON_ASCII = /[^\x20-\x7e\n]/;

const FONT_ROWS: Record<BannerId, readonly string[]> = {
  standard: standard.replaceAll('\r', '').split('\n'),
  shadow: shadow.replaceAll('\r', '').split('\n'),
  thinkertoy: thinkertoy.replaceAll('\r', '').split('\n'),
};

export function isBanner(value: string): value is BannerId {
  return Object.hasOwn(FONT_ROWS, value);
}

/**
 * Render `input` with one of the FIGlet-derived banners.
 * Matches backend.ASCIIArt + backend.PrintLine: CRLF -> LF, one LF per blank line,
 * a leading LF preserved, and no separator inserted between adjacent non-empty lines.
 * Throws RangeError for unsupported banners, non-printable ASCII, or over-long input.
 */
export function renderBanner(input: string, banner: BannerId): string {
  if (!isBanner(banner)) {
    throw new RangeError('Choose one of the supported banners.');
  }

  const text = input.replaceAll('\r', '');
  if (CONTROL_OR_NON_ASCII.test(text)) {
    throw new RangeError('Printable ASCII only. Accents, tabs and emoji are not supported.');
  }
  if (text.length > MAX_LENGTH) {
    throw new RangeError(`Keep the text to ${MAX_LENGTH} characters.`);
  }

  const rows = FONT_ROWS[banner];
  let output = '';
  let renderedLine = false;

  for (const [index, line] of text.split('\n').entries()) {
    if (line === '') {
      // The Go loop appends one LF for every empty line after the first.
      if (index !== 0) output += '\n';
      continue;
    }

    // If the input starts with an LF, the first non-empty line keeps that blank line.
    if (!renderedLine && index !== 0) output += '\n';

    for (let row = 0; row < ROWS_PER_GLYPH; row += 1) {
      for (const character of line) {
        const start = (character.charCodeAt(0) - FIRST_PRINTABLE) * FILE_STRIDE + 1;
        output += rows[start + row] ?? '';
      }
      output += '\n';
    }
    renderedLine = true;
  }

  return output;
}

/** Columns in the widest output row, for the specimen caption. */
export function outputWidth(output: string): number {
  return output.split('\n').reduce((widest, line) => Math.max(widest, line.length), 0);
}
