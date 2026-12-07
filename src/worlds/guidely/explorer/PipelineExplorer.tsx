import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ask, type AskResult, type RetrievalMode } from '@/lib/algorithms/rag';
import {
  locateSentence,
  parseAnswerSegments,
  type Highlight,
} from '@/lib/data/guidely-ui/docview';
import {
  CATEGORY_LABEL,
  CHUNK_SLIDER,
  MODES,
  PRESET_QUESTIONS,
  SIMULATION_BANNER,
} from '@/lib/data/guidely-ui/presets';
import { STAGES, formatMs, pluralise } from '@/lib/data/guidely-ui/stages';
import { DocViewer, type ViewerChunk } from './DocViewer';
import { PcaMap } from './PcaMap';
import { AnswerBody, ContextList, CorpusStrip, RankedTable, StageRail } from './Panels';
import { Segmented } from './Segmented';
import { useRagIndex } from './useRagIndex';
import './explorer.css';

const TOP_K = 4;
const STAGE_MS = 150;
const FIRST = PRESET_QUESTIONS[0];
const NO_HIGHLIGHTS: readonly Highlight[] = [];
/** Short chip tags; single-document questions are the norm and need none. */
const PRESET_TAG = { 'single-doc': null, 'multi-doc': '2 docs', unanswerable: 'no answer' } as const;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (): void => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

interface Located {
  readonly cite: number;
  readonly docId: string;
  readonly range: { start: number; end: number };
}

export default function PipelineExplorer() {
  const uid = useId();
  const reducedMotion = usePrefersReducedMotion();

  const [chunkSize, setChunkSize] = useState<number>(CHUNK_SLIDER.initial);
  const { index, building, builtIn } = useRagIndex(chunkSize);
  const [mode, setMode] = useState<RetrievalMode>('hybrid');
  const [draft, setDraft] = useState(FIRST?.question ?? '');
  const [question, setQuestion] = useState(FIRST?.question ?? '');
  const [presetId, setPresetId] = useState<string | null>(FIRST?.id ?? null);
  const [lit, setLit] = useState<number>(STAGES.length);
  const [activeCite, setActiveCite] = useState<number | null>(null);
  const [viewDocId, setViewDocId] = useState<string | null>(null);
  const [selectedChunkId, setSelectedChunkId] = useState<string | null>(null);

  const clearSelection = useCallback((): void => {
    setActiveCite(null);
    setViewDocId(null);
    setSelectedChunkId(null);
  }, []);

  /* A rebuilt index has new chunk ids, so old selections no longer point at the same text. */
  useEffect(clearSelection, [index, clearSelection]);

  const result: AskResult | null = useMemo(
    () => (index && question.trim() ? ask(index, question, { mode, k: TOP_K }) : null),
    [index, question, mode],
  );

  /* The stage rail lights up one stage at a time after each question. */
  const animateRun = useCallback(() => {
    if (reducedMotion) {
      setLit(STAGES.length);
      return () => undefined;
    }
    setLit(0);
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      setLit(n);
      if (n >= STAGES.length) window.clearInterval(id);
    }, STAGE_MS);
    return () => window.clearInterval(id);
  }, [reducedMotion]);

  const stopAnimation = useRef<(() => void) | null>(null);
  useEffect(() => () => stopAnimation.current?.(), []);

  const runQuestion = (text: string, id: string | null): void => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setDraft(text);
    setPresetId(id);
    setQuestion(trimmed);
    clearSelection();
    stopAnimation.current?.();
    stopAnimation.current = animateRun();
  };

  const submitDraft = (): void => {
    const match = PRESET_QUESTIONS.find((p) => p.question === draft.trim());
    runQuestion(draft, match?.id ?? null);
  };

  const onPreset = (id: string): void => {
    const preset = PRESET_QUESTIONS.find((p) => p.id === id);
    if (preset) runQuestion(preset.question, preset.id);
  };

  const onMode = (next: RetrievalMode): void => {
    setMode(next);
    clearSelection();
    stopAnimation.current?.();
    stopAnimation.current = animateRun();
  };

  /* Located source sentences for the answer. */
  const located: readonly Located[] = useMemo(() => {
    if (!index || !result || result.answer.status !== 'answered') return [];
    const out: Located[] = [];
    for (const seg of parseAnswerSegments(result.answer.text)) {
      const cite = result.answer.citations.find((c) => c.index === seg.cite);
      const chunk = cite ? index.chunkMap.get(cite.chunkId) : undefined;
      const doc = chunk ? index.docMap.get(chunk.docId) : undefined;
      if (!chunk || !doc) continue;
      const range = locateSentence(doc.body, chunk.span, seg.text);
      if (range) out.push({ cite: seg.cite, docId: doc.id, range });
    }
    return out;
  }, [index, result]);

  const defaultDocId =
    (result?.answer.status === 'answered' ? result.answer.citations[0]?.docId : undefined) ??
    result?.retrieved[0]?.chunk.docId ??
    result?.candidates[0]?.chunk.docId ??
    index?.documents[0]?.id ??
    '';
  const docId = viewDocId ?? defaultDocId;
  const doc = index?.docMap.get(docId) ?? null;

  const onCite = useCallback(
    (n: number): void => {
      if (!index || !result) return;
      const cite = result.answer.citations.find((c) => c.index === n);
      setActiveCite(n);
      setSelectedChunkId(null);
      if (cite) setViewDocId(cite.docId);
    },
    [index, result],
  );

  /* On narrow screens the viewer sits under the answer: a deliberate click brings it into view. */
  const revealViewer = (): void => {
    if (!window.matchMedia('(max-width: 979px)').matches) return;
    document
      .getElementById(`${uid}-viewer`)
      ?.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const onSelectChunk = (chunkId: string): void => {
    const chunk = index?.chunkMap.get(chunkId);
    if (!chunk) return;
    setActiveCite(null);
    setSelectedChunkId(chunkId);
    setViewDocId(chunk.docId);
  };

  const onOpenDoc = (id: string): void => {
    setActiveCite(null);
    setSelectedChunkId(null);
    setViewDocId(id);
  };

  const jump = (panelId: string): void => {
    const el = document.getElementById(`${uid}-${panelId}`);
    if (!el) return;
    el.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  };

  const viewerHighlights: readonly Highlight[] = useMemo(
    () =>
      located
        .filter((l) => l.docId === docId)
        .map((l) => ({ start: l.range.start, end: l.range.end, cite: l.cite, active: l.cite === activeCite })),
    [located, docId, activeCite],
  );

  const viewerChunks: readonly ViewerChunk[] = useMemo(
    () =>
      lit > 3 && result
        ? result.retrieved
            .filter((r) => r.chunk.docId === docId)
            .map((r) => ({ range: r.chunk.span, rank: r.rank, chunkId: r.chunk.id }))
        : [],
    [lit, result, docId],
  );

  const answerReady = lit >= STAGES.length;
  const liveText = !result
    ? ''
    : !answerReady
      ? ''
      : result.answer.status === 'answered'
        ? `Answer with ${pluralise(result.answer.citations.length, 'citation')}: ${result.answer.text}`
        : 'Not enough context in the knowledge base. The model declines to answer.';

  const panelId = (name: string): string => `${uid}-${name}`;

  return (
    <div
      className="gx"
      data-ready={index ? 'true' : 'false'}
      data-building={building}
      data-builder={builtIn}
      data-testid="pipeline-explorer"
    >
      <p className="gx-banner" role="note">
        <span className="gx-banner__chip gx-mono">Simulation</span>
        <span>{SIMULATION_BANNER}</span>
      </p>

      <div className="gx-top">
        <section className="gx-panel gx-ask" aria-labelledby={`${uid}-ask-h`}>
          <h3 className="gx-panel__title" id={`${uid}-ask-h`}>
            Ask the Meridian Works knowledge base
          </h3>
          <form
            className="gx-form"
            onSubmit={(event) => {
              event.preventDefault();
              submitDraft();
            }}
          >
            <label className="gx-label" htmlFor={`${uid}-q`}>
              Question
            </label>
            <div className="gx-form__row">
              <input
                id={`${uid}-q`}
                className="gx-input"
                type="text"
                name="question"
                autoComplete="off"
                spellCheck={false}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type a question about the documents…"
              />
              <button type="submit" className="gx-btn" disabled={!index || draft.trim() === ''}>
                Ask
              </button>
            </div>
          </form>
          <p className="gx-label gx-ask__presets-label" id={`${uid}-presets`}>
            Or try one of {PRESET_QUESTIONS.length} evaluation questions
          </p>
          <Segmented<string>
            label="Preset evaluation questions"
            value={presetId}
            onChange={onPreset}
            className="gx-presets"
            optionClassName="gx-preset"
            options={PRESET_QUESTIONS.map((p) => ({
              id: p.id,
              name: `${p.label} (${CATEGORY_LABEL[p.category]})`,
              hint: p.question,
              label: (
                <>
                  <span className="gx-preset__label">{p.label}</span>
                  {PRESET_TAG[p.category] ? (
                    <span className="gx-preset__cat gx-mono" data-cat={p.category}>
                      {PRESET_TAG[p.category]}
                    </span>
                  ) : null}
                </>
              ),
            }))}
          />
        </section>

        <section className="gx-panel gx-settings" aria-labelledby={`${uid}-set-h`}>
          <h3 className="gx-panel__title" id={`${uid}-set-h`}>
            Retrieval settings
          </h3>
          <div className="gx-field">
            <span className="gx-label" id={`${uid}-mode`}>
              Ranking mode
            </span>
            <Segmented<RetrievalMode>
              label="Ranking mode"
              value={mode}
              onChange={onMode}
              className="gx-seg"
              optionClassName="gx-seg__btn"
              options={MODES.map((m) => ({ id: m.id, label: m.label, hint: m.hint }))}
            />
            <p className="gx-hint">{MODES.find((m) => m.id === mode)?.hint}</p>
          </div>
          <div className="gx-field">
            <label className="gx-label" htmlFor={`${uid}-chunk`}>
              Chunk size · <output className="gx-mono">{chunkSize} characters</output>
            </label>
            <input
              id={`${uid}-chunk`}
              className="gx-range"
              type="range"
              min={CHUNK_SLIDER.min}
              max={CHUNK_SLIDER.max}
              step={CHUNK_SLIDER.step}
              value={chunkSize}
              onChange={(e) => setChunkSize(Number(e.target.value))}
              aria-valuetext={`${chunkSize} characters per chunk`}
            />
            <p className="gx-hint">Moving the slider rebuilds the whole index in your browser.</p>
          </div>
          <dl className="gx-build" data-building={building}>
            <div>
              <dt className="gx-label">Build</dt>
              <dd className="gx-mono" data-testid="build-ms">
                {index ? formatMs(index.timings.totalMs) : '…'}
              </dd>
            </div>
            <div>
              <dt className="gx-label">Chunks</dt>
              <dd className="gx-mono" data-testid="chunk-count">
                {index ? index.stats.chunkCount : '…'}
              </dd>
            </div>
            <div>
              <dt className="gx-label">Vocabulary</dt>
              <dd className="gx-mono">{index ? index.stats.vocabularySize.toLocaleString('en-US') : '…'}</dd>
            </div>
            <div>
              <dt className="gx-label">Dims</dt>
              <dd className="gx-mono">{index ? index.stats.embeddingDims : '…'}</dd>
            </div>
          </dl>
          <p className="gx-hint gx-build__status" role="status">
            {building || !index
              ? 'Building the index…'
              : `Index ready: ${pluralise(index.stats.chunkCount, 'chunk')} from ${pluralise(index.stats.documentCount, 'document')}.`}
          </p>
        </section>
      </div>

      {index ? (
        <>
          <StageRail index={index} result={result} lit={lit} onJump={(p) => jump(p)} />

          <div className="gx-mid">
            <section
              className="gx-panel gx-answer"
              id={panelId('gx-answer')}
              tabIndex={-1}
              aria-labelledby={`${uid}-ans-h`}
              data-lit={lit >= 6}
            >
              <header className="gx-panel__head">
                <span className="gx-badge gx-mono" data-lit={lit >= 6}>
                  06
                </span>
                <h3 className="gx-panel__title" id={`${uid}-ans-h`}>
                  Answer
                </h3>
                <span className="gx-pill gx-mono">extractive · no LLM</span>
              </header>
              <p className="gx-answer__q">
                <span className="gx-label">Question</span>
                {question}
              </p>
              <AnswerBody
                result={result}
                ready={answerReady}
                activeCite={activeCite}
                viewerId={`${uid}-viewer`}
                onCite={onCite}
                onPick={revealViewer}
              />
              <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
                {liveText}
              </p>
            </section>

            <section className="gx-panel gx-viewpanel" id={`${uid}-viewer`} aria-labelledby={`${uid}-doc-h`}>
              <header className="gx-panel__head">
                <h3 className="gx-panel__title" id={`${uid}-doc-h`}>
                  Source viewer
                </h3>
                <span className="gx-pill gx-mono">fictional corpus</span>
              </header>
              {doc ? (
                <DocViewer
                  index={index}
                  doc={doc}
                  highlights={answerReady ? viewerHighlights : NO_HIGHLIGHTS}
                  retrieved={viewerChunks}
                  selectedChunkId={selectedChunkId}
                  reducedMotion={reducedMotion}
                  onSelectDoc={onOpenDoc}
                />
              ) : null}
            </section>
          </div>

          <div className="gx-lower">
            <section
              className="gx-panel gx-mappanel"
              id={panelId('gx-map')}
              tabIndex={-1}
              aria-labelledby={`${uid}-map-h`}
            >
              <header className="gx-panel__head">
                <span className="gx-badge gx-mono" data-lit={lit >= 3}>
                  03
                </span>
                <h3 className="gx-panel__title" id={`${uid}-map-h`}>
                  Embedding map
                </h3>
                <span className="gx-pill gx-mono">2-D PCA</span>
              </header>
              <PcaMap
                index={index}
                result={result}
                showQuery={lit >= 3}
                showLinks={lit >= 4}
                selectedChunkId={selectedChunkId}
                onSelectChunk={onSelectChunk}
              />
            </section>

            <section
              className="gx-panel gx-corpuspanel"
              id={panelId('gx-corpus')}
              tabIndex={-1}
              aria-labelledby={`${uid}-corpus-h`}
            >
              <header className="gx-panel__head">
                <span className="gx-badge gx-mono" data-lit={lit >= 2}>
                  01
                </span>
                <h3 className="gx-panel__title" id={`${uid}-corpus-h`}>
                  Documents and chunks
                </h3>
              </header>
              <p className="gx-hint">
                Each bar is a document cut into chunks. Retrieved chunks light up with their rank; cited ones get a gold
                edge.
              </p>
              <CorpusStrip
                index={index}
                result={result}
                showHits={lit >= 4}
                showCited={lit >= 6}
                viewDocId={docId}
                onOpenDoc={onOpenDoc}
              />
            </section>
          </div>

          <section
            className="gx-panel gx-rankpanel"
            id={panelId('gx-ranked')}
            tabIndex={-1}
            aria-labelledby={`${uid}-rank-h`}
          >
            <header className="gx-panel__head">
              <span className="gx-badge gx-mono" data-lit={lit >= 4}>
                04
              </span>
              <h3 className="gx-panel__title" id={`${uid}-rank-h`}>
                Retrieval, ranked
              </h3>
              <span className="gx-pill gx-mono">
                {mode} · top {TOP_K}
              </span>
              {result ? <span className="gx-pill gx-mono">retrieval {formatMs(result.timings.retrieveMs)}</span> : null}
            </header>
            <RankedTable result={result} show={lit >= 4} selectedChunkId={selectedChunkId} onSelectChunk={onSelectChunk} />
          </section>

          <section
            className="gx-panel gx-ctxpanel"
            id={panelId('gx-context')}
            tabIndex={-1}
            aria-labelledby={`${uid}-ctx-h`}
          >
            <header className="gx-panel__head">
              <span className="gx-badge gx-mono" data-lit={lit >= 5}>
                05
              </span>
              <h3 className="gx-panel__title" id={`${uid}-ctx-h`}>
                Context handed to the answer step
              </h3>
            </header>
            <ContextList result={result} show={lit >= 5} />
          </section>
        </>
      ) : (
        <div className="gx-skeleton" aria-busy="true">
          <p className="gx-label">Building the index in a background worker…</p>
        </div>
      )}
    </div>
  );
}
