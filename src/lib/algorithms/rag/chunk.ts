/**
 * Heading- and paragraph-aware document chunker with configurable target size,
 * overlap, stable deterministic chunk IDs, and exact source character spans.
 * Pure TypeScript — zero dependencies.
 */

import type {
  Chunk,
  ChunkOptions,
  CorpusDocument,
  ResolvedChunkOptions,
} from './types';

export const DEFAULT_CHUNK_OPTIONS: ResolvedChunkOptions = {
  targetChars: 440,
  maxChars: 640,
  overlapChars: 90,
  minChunkChars: 80,
};

interface TextSegment {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

interface SectionBlock {
  readonly heading: string;
  readonly start: number;
  readonly end: number;
}

export function resolveChunkOptions(
  opts?: ChunkOptions,
): ResolvedChunkOptions {
  const targetChars = Math.max(
    80,
    opts?.targetChars ?? DEFAULT_CHUNK_OPTIONS.targetChars,
  );
  const maxChars = Math.max(
    targetChars,
    opts?.maxChars ?? Math.max(targetChars + 180, DEFAULT_CHUNK_OPTIONS.maxChars),
  );
  const overlapChars = Math.max(
    0,
    Math.min(
      Math.floor(targetChars * 0.5),
      opts?.overlapChars ?? DEFAULT_CHUNK_OPTIONS.overlapChars,
    ),
  );
  const minChunkChars = Math.max(
    1,
    Math.min(targetChars, opts?.minChunkChars ?? DEFAULT_CHUNK_OPTIONS.minChunkChars),
  );

  return {
    targetChars,
    maxChars,
    overlapChars,
    minChunkChars,
  };
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

/**
 * Trim leading/trailing whitespace from a slice while keeping exact offsets
 * so `source.slice(start, end) === text` always holds.
 */
function trimmedSpan(
  source: string,
  rawStart: number,
  rawEnd: number,
): TextSegment | null {
  let start = Math.max(0, rawStart);
  let end = Math.min(source.length, rawEnd);

  while (start < end && /\s/.test(source.charAt(start))) {
    start++;
  }
  while (end > start && /\s/.test(source.charAt(end - 1))) {
    end--;
  }

  if (start >= end) {
    return null;
  }

  return {
    start,
    end,
    text: source.slice(start, end),
  };
}

/**
 * Split a markdown-lite document body into heading-delimited sections,
 * preserving exact character offsets into `body`.
 */
function extractSections(body: string, fallbackHeading: string): SectionBlock[] {
  const headingMatches: { heading: string; index: number }[] = [];
  const headingRe = /^#{1,3}\s+(.+)$/gm;
  let match: RegExpExecArray | null = headingRe.exec(body);

  while (match !== null) {
    const rawHeading = match[1];
    if (rawHeading !== undefined) {
      headingMatches.push({
        heading: rawHeading.trim(),
        index: match.index,
      });
    }
    match = headingRe.exec(body);
  }

  if (headingMatches.length === 0) {
    const seg = trimmedSpan(body, 0, body.length);
    return seg
      ? [{ heading: fallbackHeading, start: seg.start, end: seg.end }]
      : [];
  }

  const sections: SectionBlock[] = [];
  const firstHeading = headingMatches[0];

  if (firstHeading !== undefined && firstHeading.index > 0) {
    const preamble = trimmedSpan(body, 0, firstHeading.index);
    if (preamble !== null) {
      sections.push({
        heading: fallbackHeading,
        start: preamble.start,
        end: preamble.end,
      });
    }
  }

  for (let i = 0; i < headingMatches.length; i++) {
    const current = headingMatches[i];
    if (current === undefined) {
      continue;
    }
    const next = headingMatches[i + 1];
    const sectionEnd = next !== undefined ? next.index : body.length;
    const seg = trimmedSpan(body, current.index, sectionEnd);
    if (seg !== null) {
      sections.push({
        heading: current.heading,
        start: seg.start,
        end: seg.end,
      });
    }
  }

  return sections;
}

/**
 * Split a single paragraph into sentence-like segments with exact character
 * offsets. When `forceSentenceSplit` is true (e.g., when the parent section
 * exceeds `targetChars`), always split into sentences so packing and overlap
 * operate cleanly at sentence boundaries.
 */
function splitIntoSentenceSegments(
  body: string,
  paraStart: number,
  paraEnd: number,
  maxChars: number,
  forceSentenceSplit: boolean,
): TextSegment[] {
  const slice = body.slice(paraStart, paraEnd);
  if (!forceSentenceSplit && slice.length <= maxChars) {
    const seg = trimmedSpan(body, paraStart, paraEnd);
    return seg ? [seg] : [];
  }

  const segments: TextSegment[] = [];
  const boundaryRe = /(?<=[.!?])\s+|\n+/g;
  let cursor = 0;
  let match: RegExpExecArray | null = boundaryRe.exec(slice);

  while (match !== null) {
    const segEnd = match.index;
    const seg = trimmedSpan(body, paraStart + cursor, paraStart + segEnd);
    if (seg !== null) {
      segments.push(seg);
    }
    cursor = match.index + match[0].length;
    match = boundaryRe.exec(slice);
  }

  if (cursor < slice.length) {
    const tail = trimmedSpan(body, paraStart + cursor, paraEnd);
    if (tail !== null) {
      segments.push(tail);
    }
  }

  // Fallback hard-split only if a single sentence itself exceeds maxChars
  const bounded: TextSegment[] = [];
  for (const seg of segments) {
    if (seg.text.length <= maxChars) {
      bounded.push(seg);
      continue;
    }
    let pos = seg.start;
    while (pos < seg.end) {
      let cut = Math.min(seg.end, pos + maxChars);
      if (cut < seg.end) {
        const spaceIdx = body.lastIndexOf(' ', cut);
        if (spaceIdx > pos + Math.floor(maxChars * 0.5)) {
          cut = spaceIdx;
        }
      }
      const piece = trimmedSpan(body, pos, cut);
      if (piece !== null) {
        bounded.push(piece);
      }
      pos = cut;
      while (pos < seg.end && /\s/.test(body.charAt(pos))) {
        pos++;
      }
    }
  }

  return bounded;
}

/**
 * Extract paragraph/sentence units within a section, preserving exact offsets.
 */
function extractSectionUnits(
  body: string,
  section: SectionBlock,
  targetChars: number,
  maxChars: number,
): TextSegment[] {
  const slice = body.slice(section.start, section.end);
  const forceSentenceSplit = slice.length > targetChars;
  const paraBreakRe = /\n\s*\n/g;
  const units: TextSegment[] = [];

  let cursor = 0;
  let match: RegExpExecArray | null = paraBreakRe.exec(slice);

  while (match !== null) {
    const rawStart = section.start + cursor;
    const rawEnd = section.start + match.index;
    units.push(
      ...splitIntoSentenceSegments(
        body,
        rawStart,
        rawEnd,
        maxChars,
        forceSentenceSplit,
      ),
    );
    cursor = match.index + match[0].length;
    match = paraBreakRe.exec(slice);
  }

  if (cursor < slice.length) {
    units.push(
      ...splitIntoSentenceSegments(
        body,
        section.start + cursor,
        section.end,
        maxChars,
        forceSentenceSplit,
      ),
    );
  }

  return units;
}

/**
 * Chunk a single CorpusDocument into heading/paragraph-aware chunks with
 * configurable target size, overlap, stable IDs, and exact source spans.
 */
export function chunkDocument(
  doc: CorpusDocument,
  opts?: ChunkOptions,
): Chunk[] {
  const resolved = resolveChunkOptions(opts);
  const sections = extractSections(doc.body, doc.title);
  const chunks: Chunk[] = [];

  for (const section of sections) {
    const units = extractSectionUnits(
      doc.body,
      section,
      resolved.targetChars,
      resolved.maxChars,
    );
    if (units.length === 0) {
      continue;
    }

    let i = 0;
    while (i < units.length) {
      const startUnitIdx = i;
      const firstUnit = units[startUnitIdx];
      if (firstUnit === undefined) {
        break;
      }

      let endUnitIdx = startUnitIdx;
      while (endUnitIdx + 1 < units.length) {
        const candidateUnit = units[endUnitIdx + 1];
        if (candidateUnit === undefined) {
          break;
        }
        const candidateSpanLen = candidateUnit.end - firstUnit.start;
        if (candidateSpanLen <= resolved.targetChars) {
          endUnitIdx++;
        } else if (
          endUnitIdx === startUnitIdx &&
          candidateSpanLen <= resolved.maxChars
        ) {
          // If the very first unit is just a short heading line, attach the
          // following unit so we don't emit a heading-only stub chunk.
          const isHeadingOnly = firstUnit.text.startsWith('#') && !firstUnit.text.includes('\n');
          if (isHeadingOnly || firstUnit.text.length < resolved.minChunkChars) {
            endUnitIdx++;
          } else {
            break;
          }
        } else {
          break;
        }
      }

      const lastUnit = units[endUnitIdx];
      if (lastUnit === undefined) {
        break;
      }

      const spanSeg = trimmedSpan(doc.body, firstUnit.start, lastUnit.end);
      if (spanSeg !== null) {
        const chunkIndex = chunks.length;
        chunks.push({
          id: `${doc.id}::c${String(chunkIndex).padStart(2, '0')}`,
          docId: doc.id,
          docTitle: doc.title,
          docType: doc.type,
          department: doc.department,
          heading: section.heading,
          index: chunkIndex,
          text: spanSeg.text,
          span: { start: spanSeg.start, end: spanSeg.end },
          wordCount: countWords(spanSeg.text),
          charCount: spanSeg.text.length,
        });
      }

      if (endUnitIdx >= units.length - 1) {
        break;
      }

      // Advance `i` with unit-level overlap up to `overlapChars`,
      // always guaranteeing forward progress (nextIdx > startUnitIdx).
      let nextIdx = endUnitIdx + 1;
      if (resolved.overlapChars > 0) {
        let overlapBudget = 0;
        let backIdx = endUnitIdx;
        while (backIdx > startUnitIdx) {
          const prevUnit = units[backIdx];
          if (prevUnit === undefined) {
            break;
          }
          const unitLen = prevUnit.end - prevUnit.start;
          if (overlapBudget + unitLen <= resolved.overlapChars || backIdx === endUnitIdx) {
            overlapBudget += unitLen;
            nextIdx = backIdx;
            if (overlapBudget >= resolved.overlapChars) {
              break;
            }
          } else {
            break;
          }
          backIdx--;
        }
      }

      i = Math.max(startUnitIdx + 1, nextIdx);
    }
  }

  return chunks;
}

/**
 * Chunk an entire corpus deterministically.
 */
export function chunkCorpus(
  corpus: readonly CorpusDocument[],
  opts?: ChunkOptions,
): Chunk[] {
  const allChunks: Chunk[] = [];
  for (const doc of corpus) {
    allChunks.push(...chunkDocument(doc, opts));
  }
  return allChunks;
}
