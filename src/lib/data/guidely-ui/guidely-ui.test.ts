import { describe, expect, it } from 'vitest';
import { ask, buildIndex, type RetrievalMode } from '@/lib/algorithms/rag';
import { MERIDIAN_CORPUS, MERIDIAN_EVAL_QUESTIONS } from '@/lib/data/guidely/corpus';
import {
  locateSentence,
  markerIndexes,
  overlaps,
  parseAnswerSegments,
  parseDocBlocks,
  splitRun,
  type Highlight,
} from './docview';
import { makeScaler } from './map';
import { CHUNK_SLIDER, DATASET_ROWS, PRESET_QUESTIONS, departmentColors, SIMULATION_BANNER } from './presets';
import { inlineParts, sectionByTitle, splitSections } from './sections';
import { chunkPreview, formatMs, formatScore, stageSummaries, topTerms } from './stages';

const index = buildIndex(MERIDIAN_CORPUS);

describe('docview — locating answer sentences', () => {
  it('maps every cited sentence of every answerable preset back to a raw range, in all modes', () => {
    const modes: RetrievalMode[] = ['vector', 'bm25', 'hybrid'];
    let located = 0;
    for (const mode of modes) {
      for (const q of MERIDIAN_EVAL_QUESTIONS) {
        const result = ask(index, q.question, { mode, k: 4 });
        if (result.answer.status !== 'answered') continue;
        for (const seg of parseAnswerSegments(result.answer.text)) {
          const cite = result.answer.citations.find((c) => c.index === seg.cite);
          expect(cite, `${q.id}/${mode} cite ${seg.cite}`).toBeDefined();
          const chunk = index.chunkMap.get(cite!.chunkId)!;
          const doc = index.docMap.get(chunk.docId)!;
          const range = locateSentence(doc.body, chunk.span, seg.text);
          expect(range, `${q.id}/${mode}: ${seg.text}`).not.toBeNull();
          const raw = doc.body.slice(range!.start, range!.end);
          expect(raw.replace(/\*\*|`/g, '').length).toBeGreaterThanOrEqual(seg.text.replace(/\.$/, '').length);
          located += 1;
        }
      }
    }
    expect(located).toBeGreaterThan(20);
  });

  it('returns null for text that is not in the span', () => {
    const doc = MERIDIAN_CORPUS[0]!;
    expect(locateSentence(doc.body, { start: 0, end: 80 }, 'Zebras graze quietly on the savannah.')).toBeNull();
  });

  it('strips bold, code and bullet markers when mapping', () => {
    const body = '## Head\n- **Bold** item with `code` here.\nPlain line.';
    const range = locateSentence(body, { start: 0, end: body.length }, 'Bold item with code here.');
    expect(range).not.toBeNull();
    expect(body.slice(range!.start, range!.end)).toBe('Bold** item with `code` here.');
    expect(markerIndexes(body).size).toBe(2 + 4 + 2);
  });
});

describe('docview — answer segments and blocks', () => {
  it('splits cited text into sentence + citation pairs', () => {
    const segments = parseAnswerSegments('First fact here. [1] Second fact stands alone. [2] Third from one. [1]');
    expect(segments).toEqual([
      { text: 'First fact here.', cite: 1 },
      { text: 'Second fact stands alone.', cite: 2 },
      { text: 'Third from one.', cite: 1 },
    ]);
  });

  it('parses blocks whose runs reproduce the visible text', () => {
    const doc = MERIDIAN_CORPUS.find((d) => d.id === 'faq-internal')!;
    const blocks = parseDocBlocks(doc.body);
    expect(blocks.length).toBeGreaterThan(3);
    expect(blocks.some((b) => b.kind === 'h2')).toBe(true);
    for (const block of blocks) {
      for (const run of block.runs) {
        expect(doc.body.slice(run.start, run.end)).toBe(run.text);
        expect(run.text).not.toMatch(/\*\*/);
      }
    }
    expect(blocks.flatMap((b) => b.runs).some((r) => r.code)).toBe(true);
  });

  it('cuts runs on highlight boundaries and lets the active highlight win', () => {
    const run = { text: 'abcdefghij', start: 100, end: 110, strong: false, code: false };
    const hl: Highlight[] = [
      { start: 102, end: 106, cite: 1, active: false },
      { start: 104, end: 108, cite: 2, active: true },
    ];
    const pieces = splitRun(run, hl);
    expect(pieces.map((p) => p.text).join('')).toBe('abcdefghij');
    expect(pieces.map((p) => [p.text, p.highlight?.cite ?? 0])).toEqual([
      ['ab', 0],
      ['cd', 1],
      ['ef', 2],
      ['gh', 2],
      ['ij', 0],
    ]);
    expect(splitRun(run, [])).toHaveLength(1);
  });

  it('detects overlapping ranges', () => {
    expect(overlaps({ start: 0, end: 5 }, { start: 4, end: 9 })).toBe(true);
    expect(overlaps({ start: 0, end: 5 }, { start: 5, end: 9 })).toBe(false);
  });
});

describe('map — PCA to SVG scaling', () => {
  const frame = { width: 400, height: 300, padding: 20 };

  it('keeps every point inside the padded frame and flips y', () => {
    const pts = index.chunkPoints2D;
    const scale = makeScaler(pts, frame);
    for (const p of pts) {
      const s = scale(p);
      expect(s.x).toBeGreaterThanOrEqual(frame.padding - 1e-6);
      expect(s.x).toBeLessThanOrEqual(frame.width - frame.padding + 1e-6);
      expect(s.y).toBeGreaterThanOrEqual(frame.padding - 1e-6);
      expect(s.y).toBeLessThanOrEqual(frame.height - frame.padding + 1e-6);
    }
    const probe = makeScaler([{ x: 0, y: 0 }, { x: 1, y: 1 }], frame);
    expect(probe({ x: 0, y: 1 }).y).toBeLessThan(probe({ x: 0, y: 0 }).y);
  });

  it('uses a uniform scale and survives degenerate input', () => {
    const wide = makeScaler([{ x: 0, y: 0 }, { x: 10, y: 1 }], frame);
    const a = wide({ x: 0, y: 0 });
    const b = wide({ x: 10, y: 0 });
    const c = wide({ x: 0, y: 1 });
    expect((b.x - a.x) / 10).toBeCloseTo(wide.scale);
    expect(Math.abs(a.y - c.y)).toBeCloseTo(wide.scale);
    const one = makeScaler([{ x: 3, y: 3 }], frame);
    expect(Number.isFinite(one({ x: 3, y: 3 }).x)).toBe(true);
    expect(Number.isFinite(makeScaler([], frame)({ x: 0, y: 0 }).y)).toBe(true);
  });

  it('includes the query point when it is part of the domain', () => {
    const query = { x: 5, y: -5 };
    const scale = makeScaler([...index.chunkPoints2D, query], frame);
    const s = scale(query);
    expect(s.x).toBeGreaterThanOrEqual(0);
    expect(s.x).toBeLessThanOrEqual(frame.width);
    expect(s.y).toBeLessThanOrEqual(frame.height);
  });
});

describe('presets, stages and sections', () => {
  it('exposes the 12 eval questions and user-reported dataset counts', () => {
    expect(PRESET_QUESTIONS).toHaveLength(12);
    expect(PRESET_QUESTIONS.filter((q) => q.category === 'unanswerable')).toHaveLength(2);
    const counts = Object.fromEntries(DATASET_ROWS.map((r) => [r.item, r.count]));
    expect(counts['Files']).toBe(454);
    expect(counts['Knowledge-base documents']).toBe(395);
    expect(counts['Employee profiles']).toBe(120);
    expect(counts['Departments']).toBe(16);
    expect(counts['Evaluation questions']).toBe(200);
    expect(SIMULATION_BANNER).toContain('Guidely itself is in development.');
  });

  it('assigns stable department colours', () => {
    const colors = departmentColors(MERIDIAN_CORPUS.map((d) => d.department));
    expect(Object.keys(colors).length).toBeGreaterThan(3);
    expect(departmentColors(['b', 'a'])).toEqual(departmentColors(['a', 'b']));
  });

  it('formats scores and times', () => {
    expect(formatScore(0.5)).toBe('0.500');
    expect(formatMs(3.456)).toBe('3.5 ms');
    expect(formatMs(63.4)).toBe('63 ms');
  });

  it('summarises every stage and lists top terms', () => {
    const result = ask(index, PRESET_QUESTIONS[0]!.question, { mode: 'hybrid', k: 4 });
    const s = stageSummaries(index, result);
    expect(s.documents.headline).toBe('20 documents');
    expect(s.answer.headline).toMatch(/citation/);
    const terms = topTerms(result.retrieved[0]!);
    expect(terms.length).toBeGreaterThan(0);
    expect(terms.length).toBeLessThanOrEqual(4);
    const refused = stageSummaries(index, ask(index, PRESET_QUESTIONS[10]!.question, { mode: 'vector', k: 4 }));
    expect(refused.answer.headline).toBe('declined');
    expect(stageSummaries(index, null).answer.headline).toBe('waiting for a question');
    expect(chunkPreview('## Head\nSome  text\nacross lines', 12)).toBe('Some text a…');
  });

  it('splits an MDX body into sections and inline code', () => {
    const sections = splitSections('## One\n\nFirst para\nwraps.\n\nSecond `code` para.\n\n## Two\n\nOnly.');
    expect(sections.map((s) => s.title)).toEqual(['One', 'Two']);
    expect(sections[0]?.paragraphs).toEqual(['First para wraps.', 'Second `code` para.']);
    expect(sectionByTitle(sections, 'two')?.paragraphs).toEqual(['Only.']);
    expect(inlineParts('a `b` c')).toEqual([
      { text: 'a ', code: false },
      { text: 'b', code: true },
      { text: ' c', code: false },
    ]);
  });
});

describe('worker hand-off', () => {
  it('survives structured clone, so a worker-built index answers like a local one', () => {
    const cloned = structuredClone(index);
    for (const preset of PRESET_QUESTIONS) {
      const here = ask(index, preset.question, { mode: 'hybrid', k: 4 });
      const there = ask(cloned, preset.question, { mode: 'hybrid', k: 4 });
      expect(there.answer.text).toBe(here.answer.text);
      expect(there.retrieved.map((r) => r.chunk.id)).toEqual(here.retrieved.map((r) => r.chunk.id));
      expect(there.queryVector.point2D).toEqual(here.queryVector.point2D);
    }
  });

  it('changes the chunk count with the chunk size', () => {
    const small = buildIndex(MERIDIAN_CORPUS, { chunk: { targetChars: CHUNK_SLIDER.min } });
    const large = buildIndex(MERIDIAN_CORPUS, { chunk: { targetChars: CHUNK_SLIDER.max } });
    expect(small.stats.chunkCount).toBeGreaterThan(large.stats.chunkCount);
  });
});
