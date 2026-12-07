/**
 * Document-viewer helpers for the Guidely pipeline explorer.
 *
 * The extractive answer composer returns plain sentences (bullets, **bold** and `code` markers
 * stripped). To highlight those exact sentences inside the source document we map them back to
 * raw character offsets of `doc.body`, then split inline runs on those offsets.
 * Pure TypeScript, no DOM.
 */

export interface Range {
  readonly start: number;
  readonly end: number;
}

export interface InlineRun {
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly strong: boolean;
  readonly code: boolean;
}

export interface DocBlock {
  readonly kind: 'h2' | 'h3' | 'p' | 'li';
  readonly start: number;
  readonly end: number;
  readonly runs: readonly InlineRun[];
}

export interface Highlight extends Range {
  /** Citation number the range belongs to. */
  readonly cite: number;
  readonly active: boolean;
}

export interface RunPiece {
  readonly text: string;
  readonly strong: boolean;
  readonly code: boolean;
  readonly highlight: Highlight | null;
}

export interface AnswerSegment {
  readonly text: string;
  readonly cite: number;
}

const BULLET = /^\s*[-*]\s+/;
const STRONG = /\*\*([^*\n]+)\*\*/g;
const CODE = /`([^`\n]+)`/g;

/** Raw indexes of markdown marker characters that the answer composer strips. */
export function markerIndexes(body: string): Set<number> {
  const drop = new Set<number>();
  let offset = 0;
  for (const line of body.split('\n')) {
    const lineStart = offset;
    offset += line.length + 1;
    const bullet = BULLET.exec(line);
    if (bullet) {
      for (let i = 0; i < bullet[0].length; i++) drop.add(lineStart + i);
    }
    for (const m of line.matchAll(STRONG)) {
      const at = lineStart + m.index;
      drop.add(at);
      drop.add(at + 1);
      drop.add(at + m[0].length - 2);
      drop.add(at + m[0].length - 1);
    }
    for (const m of line.matchAll(CODE)) {
      const at = lineStart + m.index;
      drop.add(at);
      drop.add(at + m[0].length - 1);
    }
  }
  return drop;
}

/**
 * Find a (marker-stripped) answer sentence inside `body[span]` and return its raw range.
 * Returns null when the sentence cannot be located (the caller then highlights the chunk only).
 */
export function locateSentence(body: string, span: Range, sentence: string): Range | null {
  const drop = markerIndexes(body);
  let stripped = '';
  const map: number[] = [];
  for (let i = span.start; i < span.end && i < body.length; i++) {
    if (drop.has(i)) continue;
    stripped += body.charAt(i);
    map.push(i);
  }
  const candidates = [sentence, sentence.replace(/\.$/, '')].filter((c) => c.length > 0);
  for (const candidate of candidates) {
    const at = stripped.indexOf(candidate);
    if (at < 0) continue;
    const first = map[at];
    const last = map[at + candidate.length - 1];
    if (first === undefined || last === undefined) continue;
    return { start: first, end: last + 1 };
  }
  return null;
}

/** Split `Sentence one. [1] Sentence two. [2]` into segments. */
export function parseAnswerSegments(text: string): AnswerSegment[] {
  const segments: AnswerSegment[] = [];
  for (const m of text.matchAll(/(.+?)\s\[(\d+)\](?=\s|$)/g)) {
    const sentence = m[1]?.trim();
    const cite = Number(m[2]);
    if (sentence && Number.isFinite(cite)) segments.push({ text: sentence, cite });
  }
  return segments;
}

function insideAny(i: number, ranges: readonly Range[]): boolean {
  return ranges.some((r) => i >= r.start && i < r.end);
}

/** Parse a markdown-lite body into blocks with inline runs that keep raw offsets. */
export function parseDocBlocks(body: string): DocBlock[] {
  const drop = markerIndexes(body);
  const blocks: DocBlock[] = [];
  let offset = 0;
  for (const line of body.split('\n')) {
    const lineStart = offset;
    offset += line.length + 1;
    if (line.trim() === '') continue;

    let kind: DocBlock['kind'] = 'p';
    let from = lineStart;
    const heading = /^(#{2,3})\s+/.exec(line);
    if (heading) {
      kind = heading[1]?.length === 2 ? 'h2' : 'h3';
      from = lineStart + heading[0].length;
    } else if (BULLET.test(line)) {
      kind = 'li';
    }
    const end = lineStart + line.length;

    const strongRanges: Range[] = [...line.matchAll(STRONG)].map((m) => ({
      start: lineStart + m.index + 2,
      end: lineStart + m.index + m[0].length - 2,
    }));
    const codeRanges: Range[] = [...line.matchAll(CODE)].map((m) => ({
      start: lineStart + m.index + 1,
      end: lineStart + m.index + m[0].length - 1,
    }));

    const runs: InlineRun[] = [];
    let runStart = -1;
    let runStrong = false;
    let runCode = false;
    const flush = (to: number): void => {
      if (runStart >= 0 && to > runStart) {
        runs.push({
          text: body.slice(runStart, to),
          start: runStart,
          end: to,
          strong: runStrong,
          code: runCode,
        });
      }
      runStart = -1;
    };
    for (let i = from; i < end; i++) {
      if (drop.has(i)) {
        flush(i);
        continue;
      }
      const strong = insideAny(i, strongRanges);
      const code = insideAny(i, codeRanges);
      if (runStart >= 0 && (strong !== runStrong || code !== runCode)) flush(i);
      if (runStart < 0) {
        runStart = i;
        runStrong = strong;
        runCode = code;
      }
    }
    flush(end);
    if (runs.length > 0) blocks.push({ kind, start: from, end, runs });
  }
  return blocks;
}

/** Cut one inline run on highlight boundaries. Active highlights win when ranges overlap. */
export function splitRun(run: InlineRun, highlights: readonly Highlight[]): RunPiece[] {
  const relevant = highlights.filter((h) => h.start < run.end && h.end > run.start);
  if (relevant.length === 0) {
    return [{ text: run.text, strong: run.strong, code: run.code, highlight: null }];
  }
  const cuts = new Set<number>([run.start, run.end]);
  for (const h of relevant) {
    cuts.add(Math.max(run.start, h.start));
    cuts.add(Math.min(run.end, h.end));
  }
  const points = [...cuts].sort((a, b) => a - b);
  const pieces: RunPiece[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (a === undefined || b === undefined || b <= a) continue;
    const covering = relevant.filter((h) => h.start <= a && h.end >= b);
    const highlight = covering.find((h) => h.active) ?? covering[0] ?? null;
    pieces.push({
      text: run.text.slice(a - run.start, b - run.start),
      strong: run.strong,
      code: run.code,
      highlight,
    });
  }
  return pieces;
}

/** True when `[start, end)` of a block intersects the range. */
export function overlaps(a: Range, b: Range): boolean {
  return a.start < b.end && a.end > b.start;
}
