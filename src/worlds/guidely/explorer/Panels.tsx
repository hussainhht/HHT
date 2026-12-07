import type { AskResult, RagIndex, RetrievedChunk } from '@/lib/algorithms/rag';
import { parseAnswerSegments } from '@/lib/data/guidely-ui/docview';
import { REFUSAL_HEADLINE, TYPE_COLOR, TYPE_LABEL } from '@/lib/data/guidely-ui/presets';
import {
  STAGES,
  chunkPreview,
  formatScore,
  stageSummaries,
  topTerms,
} from '@/lib/data/guidely-ui/stages';

/* ───────────────────────── Stage rail ───────────────────────── */

interface StageRailProps {
  readonly index: RagIndex;
  readonly result: AskResult | null;
  /** Number of stages lit so far (0–6). */
  readonly lit: number;
  readonly onJump: (panelId: string) => void;
}

export function StageRail({ index, result, lit, onJump }: StageRailProps) {
  const summaries = stageSummaries(index, result);
  return (
    <ol className="gx-rail" aria-label="Pipeline stages">
      {STAGES.map((stage, i) => {
        const state = i < lit ? (i === lit - 1 && lit < STAGES.length ? 'current' : 'done') : 'idle';
        const summary = summaries[stage.id];
        return (
          <li key={stage.id} className="gx-rail__item" data-state={state}>
            <button
              type="button"
              className="gx-rail__btn"
              onClick={() => onJump(stage.panel)}
            >
              <span className="gx-rail__num gx-mono">{String(i + 1).padStart(2, '0')}</span>{' '}
              <span className="gx-rail__label">{stage.label}</span>{' '}
              <span className="gx-rail__headline">{summary.headline}</span>{' '}
              <span className="gx-rail__detail">{summary.detail}</span>
              <span className="visually-hidden">. Jump to panel.</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/* ───────────────────────── Corpus + chunks ───────────────────────── */

interface CorpusStripProps {
  readonly index: RagIndex;
  readonly result: AskResult | null;
  readonly showHits: boolean;
  readonly showCited: boolean;
  readonly viewDocId: string;
  readonly onOpenDoc: (docId: string, chunkId?: string) => void;
}

export function CorpusStrip({ index, result, showHits, showCited, viewDocId, onOpenDoc }: CorpusStripProps) {
  const ranks = new Map((result?.retrieved ?? []).map((r) => [r.chunk.id, r.rank]));
  const cited = new Set(result?.answer.status === 'answered' ? result.answer.citations.map((c) => c.chunkId) : []);
  return (
    <ul className="gx-corpus" aria-label="Documents and their chunks">
      {index.documents.map((doc) => {
        const chunks = index.chunks.filter((c) => c.docId === doc.id);
        const hits = chunks.filter((c) => ranks.has(c.id));
        const best = hits.length ? Math.min(...hits.map((c) => ranks.get(c.id) ?? 99)) : null;
        return (
          <li key={doc.id}>
            <button
              type="button"
              className="gx-corpus__row"
              data-open={doc.id === viewDocId}
              onClick={() => onOpenDoc(doc.id)}
            >
              <span className="gx-corpus__dot" style={{ background: TYPE_COLOR[doc.type] }} aria-hidden="true" />
              <span className="gx-corpus__title">{doc.title}</span>
              <span className="visually-hidden">
                , {chunks.length} chunks{showHits && best ? `, best hit rank ${best}` : ''}. Open in viewer.
              </span>
              <span className="gx-corpus__strip" aria-hidden="true">
                {chunks.map((c) => {
                  const rank = showHits ? ranks.get(c.id) : undefined;
                  return (
                    <span
                      key={c.id}
                      className="gx-corpus__chunk"
                      style={{ flexGrow: c.charCount }}
                      data-rank={rank}
                      data-cited={showCited && cited.has(c.id) ? 'true' : undefined}
                      title={`${TYPE_LABEL[doc.type]} · ${c.heading} · ${c.charCount} characters`}
                    >
                      {rank ? <i>{rank}</i> : null}
                    </span>
                  );
                })}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ───────────────────────── Ranked table ───────────────────────── */

interface RankedTableProps {
  readonly result: AskResult | null;
  readonly show: boolean;
  readonly selectedChunkId: string | null;
  readonly onSelectChunk: (chunkId: string) => void;
}

export function RankedTable({ result, show, selectedChunkId, onSelectChunk }: RankedTableProps) {
  const kept = new Set((result?.retrieved ?? []).map((r) => r.chunk.id));
  const rows: readonly RetrievedChunk[] = show && result ? result.candidates : [];
  const maxScore = Math.max(0.0001, ...rows.map((r) => r.score));
  return (
    <div className="gx-table-wrap" role="region" aria-label="Ranked chunks" tabIndex={0}>
      <table className="gx-table">
        <caption className="visually-hidden">
          Candidate chunks ranked by score. Rows above the cut-off are passed on as context.
        </caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Score</th>
            <th scope="col">Source</th>
            <th scope="col">Passage</th>
            <th scope="col">Top terms</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={5} className="gx-table__empty">
                {!result
                  ? 'Ask a question to rank the chunks.'
                  : show
                    ? 'No chunk shares a term with this question.'
                    : 'Ranking…'}
              </td>
            </tr>
          ) : (
            rows.map((item, i) => {
              const isKept = kept.has(item.chunk.id);
              return (
                <tr key={item.chunk.id} data-kept={isKept} data-selected={selectedChunkId === item.chunk.id}>
                  <td className="gx-mono">{isKept ? item.rank : '–'}</td>
                  <td>
                    <span className="gx-score gx-mono">{formatScore(item.score)}</span>
                    <span className="gx-score__bar" aria-hidden="true">
                      <span style={{ width: `${Math.round((item.score / maxScore) * 100)}%` }} />
                    </span>
                    <span className="gx-score__parts gx-mono">
                      v {item.vectorScore.toFixed(2)} · b {item.bm25Normalized.toFixed(2)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="gx-table__src"
                      onClick={() => onSelectChunk(item.chunk.id)}
                      data-testid={`ranked-row-${i}`}
                    >
                      <span className="gx-serif">{item.chunk.docTitle}</span>{' '}
                      <span className="gx-mono">{item.chunk.heading}</span>
                      <span className="visually-hidden">. Open in viewer.</span>
                    </button>
                  </td>
                  <td className="gx-table__preview">{chunkPreview(item.chunk.text)}</td>
                  <td>
                    <ul className="gx-terms" aria-label="Top contributing terms">
                      {topTerms(item).map((term) => (
                        <li key={term} className="gx-mono">
                          {term}
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ───────────────────────── Context window ───────────────────────── */

interface ContextListProps {
  readonly result: AskResult | null;
  readonly show: boolean;
}

export function ContextList({ result, show }: ContextListProps) {
  const entries = show && result ? result.contextWindow : [];
  if (entries.length === 0) {
    return (
      <p className="gx-empty">
        {result?.answer.status === 'insufficient-context'
          ? 'Nothing cleared the relevance threshold, so no context is passed on.'
          : 'The passages handed to the answer step appear here.'}
      </p>
    );
  }
  return (
    <ol className="gx-context">
      {entries.map((e) => (
        <li key={e.chunkId} className="gx-context__item" data-cited={e.citationIndex > 0}>
          <p className="gx-context__head">
            <span className="gx-mono">{e.citationIndex > 0 ? `[${e.citationIndex}]` : 'not cited'}</span>
            <span className="gx-mono">{formatScore(e.score)}</span>
          </p>
          <p className="gx-serif gx-context__title">{e.docTitle}</p>
          <p className="gx-context__text">{chunkPreview(e.text, 190)}</p>
        </li>
      ))}
    </ol>
  );
}

/* ───────────────────────── Answer ───────────────────────── */

interface AnswerPanelProps {
  readonly result: AskResult | null;
  readonly ready: boolean;
  readonly activeCite: number | null;
  readonly viewerId: string;
  /** Show a citation's sentence (hover, focus or click). */
  readonly onCite: (n: number) => void;
  /** A deliberate click, after `onCite`. */
  readonly onPick: () => void;
}

export function AnswerBody({ result, ready, activeCite, viewerId, onCite, onPick }: AnswerPanelProps) {
  if (!result) return <p className="gx-empty">Ask a question to run the pipeline.</p>;
  if (!ready) return <p className="gx-empty gx-empty--pending">Composing from the retrieved passages…</p>;

  const { answer } = result;
  if (answer.status === 'insufficient-context') {
    return (
      <div className="gx-refusal">
        <p className="gx-refusal__title">{REFUSAL_HEADLINE}</p>
        <p>
          The best passage scored <span className="gx-mono">{formatScore(answer.topScore)}</span>, below the{' '}
          <span className="gx-mono">{formatScore(answer.threshold)}</span> threshold, so the model declines instead of
          guessing. Try a preset, or reuse words that appear in the documents.
        </p>
      </div>
    );
  }

  const segments = parseAnswerSegments(answer.text);
  return (
    <div className="gx-answer__body">
      <p className="gx-answer__text">
        {segments.map((seg, i) => (
          <span key={i} className="gx-sent" data-active={activeCite === seg.cite} onMouseEnter={() => onCite(seg.cite)}>
            {seg.text}{' '}
            <button
              type="button"
              className="gx-cite"
              aria-label={`Citation ${seg.cite}: ${answer.citations.find((c) => c.index === seg.cite)?.docTitle ?? 'source'}. Highlight the source sentence.`}
              aria-current={activeCite === seg.cite ? 'true' : undefined}
              aria-controls={viewerId}
              onFocus={() => onCite(seg.cite)}
              onClick={() => {
                onCite(seg.cite);
                onPick();
              }}
            >
              [{seg.cite}]
            </button>{' '}
          </span>
        ))}
      </p>
      <ol className="gx-sources" aria-label="Sources">
        {answer.citations.map((c) => (
          <li key={c.index}>
            <button
              type="button"
              className="gx-source"
              data-active={activeCite === c.index}
              aria-controls={viewerId}
              onClick={() => {
                onCite(c.index);
                onPick();
              }}
            >
              <span className="gx-source__n gx-mono">{c.index}</span>{' '}
              <span className="gx-source__main">
                <span className="gx-serif">{c.docTitle}</span>{' '}
                <span className="gx-mono">
                  {c.heading} · {formatScore(c.score)}
                </span>
              </span>
              <span className="visually-hidden">. Show in viewer.</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
