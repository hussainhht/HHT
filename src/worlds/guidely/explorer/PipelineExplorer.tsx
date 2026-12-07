import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { ask, buildIndex, type AskResult, type RagIndex, type RetrievalMode } from '@/lib/algorithms/rag';
import { MERIDIAN_CORPUS } from '@/lib/data/guidely/corpus';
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
import './explorer.css';

const TOP_K = 4;
const STAGE_MS = 150;
const FIRST = PRESET_QUESTIONS[0];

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

/** Run `task` when the main thread is idle (falls back to a short timeout). Returns a canceller. */
function scheduleIdle(task: () => void, delay: number): () => void {
  let cancelled = false;
  let idleId: number | undefined;
  const timer = window.setTimeout(() => {
    const run = (): void => {
      if (!cancelled) task();
    };
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(run, { timeout: 500 });
    } else {
      run();
    }
  }, delay);
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
    if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleId);
  };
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
  const [index, setIndex] = useState<RagIndex | null>(null);
  const [building, setBuilding] = useState(true);
  const [mode, setMode] = useState<RetrievalMode>('hybrid');
  const [draft, setDraft] = useState(FIRST?.question ?? '');
  const [question, setQuestion] = useState(FIRST?.question ?? '');
  const [presetId, setPresetId] = useState<string | null>(FIRST?.id ?? null);
  const [lit, setLit] = useState<number>(STAGES.length);
  const [activeCite, setActiveCite] = useState<number | null>(null);
  const [viewDocId, setViewDocId] = useState<string | null>(null);
  const [selectedChunkId, setSelectedChunkId] = useState<string | null>(null);
  const runCount = useRef(0);

  /* Index build: idle callback, debounced while the slider moves. */
  useEffect(() => {
    setBuilding(true);
    const first = runCount.current === 0;
    runCount.current += 1;
    return scheduleIdle(
      () => {
        setIndex(buildIndex(MERIDIAN_CORPUS, { chunk: { targetChars: chunkSize } }));
        setBuilding(false);
      },
      first ? 0 : 140,
    );
  }, [chunkSize]);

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

  const ask$ = (text: string, id: string | null): void => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setDraft(text);
    setPresetId(id);
    setQuestion(trimmed);
    setActiveCite(null);
    setViewDocId(null);
    setSelectedChunkId(null);
    stopAnimation.current?.();
    stopAnimation.current = animateRun();
  };

  const onSubmit = (event: FormEvent): void => {
    event.preventDefault();
    const match = PRESET_QUESTIONS.find((p) => p.question === draft.trim());
    ask$(draft, match?.id ?? null);
  };

  const onPreset = (id: string): void => {
    const preset = PRESET_QUESTIONS.find((p) => p.id === id);
    if (preset) ask$(preset.question, preset.id);
  };

  const onMode = (next: RetrievalMode): void => {
    setMode(next);
    setActiveCite(null);
    setViewDocId(null);
    setSelectedChunkId(null);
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
    <div className="gx" data-ready={index ? 'true' : 'false'} data-testid="pipeline-explorer">
      <p className="gx-banner" role="note">
        <span className="gx-banner__chip gx-mono">Simulation</span>
        <span>{SIMULATION_BANNER}</span>
      </p>

      <div className="gx-top">
        <section className="gx-panel gx-ask" aria-labelledby={`${uid}-ask-h`}>
          <h3 className="gx-panel__title" id={`${uid}-ask-h`}>
            Ask the Meridian Works knowledge base
          </h3>
          <form className="gx-form" onSubmit={onSubmit}>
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
            Or try one of the 12 evaluation questions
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
                  <span className="gx-preset__cat gx-mono" data-cat={p.category}>
                    {CATEGORY_LABEL[p.category]}
                  </span>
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
          <dl className="gx-build" aria-live="polite" data-building={building}>
            <div>
              <dt className="gx-label">Build</dt>
              <dd className="gx-mono" data-testid="build-ms">
                {building && !index ? '…' : index ? formatMs(index.timings.totalMs) : '…'}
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
          <p className="gx-hint gx-build__status" aria-live="polite">
            {building ? 'Rebuilding the index…' : index ? `Index ready: ${pluralise(index.stats.chunkCount, 'chunk')} from ${pluralise(index.stats.documentCount, 'document')}.` : 'Preparing the index…'}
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
              <AnswerBody result={result} ready={answerReady} activeCite={activeCite} onCite={onCite} />
              <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
                {liveText}
              </p>
            </section>

            <section className="gx-panel gx-viewpanel" aria-labelledby={`${uid}-doc-h`}>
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
                  highlights={answerReady ? viewerHighlights : []}
                  retrieved={viewerChunks}
                  selectedChunkId={selectedChunkId}
                  activeCite={activeCite}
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
          <p className="gx-label">Building the index in an idle callback…</p>
        </div>
      )}
    </div>
  );
}
