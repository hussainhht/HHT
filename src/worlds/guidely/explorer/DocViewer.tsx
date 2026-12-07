import { Fragment, useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { CorpusDocument, RagIndex } from '@/lib/algorithms/rag';
import { overlaps, parseDocBlocks, splitRun, type Highlight, type Range } from '@/lib/data/guidely-ui/docview';
import { TYPE_COLOR, TYPE_LABEL } from '@/lib/data/guidely-ui/presets';

export interface ViewerChunk {
  readonly range: Range;
  readonly rank: number;
  readonly chunkId: string;
}

interface DocViewerProps {
  readonly index: RagIndex;
  readonly doc: CorpusDocument;
  readonly highlights: readonly Highlight[];
  readonly retrieved: readonly ViewerChunk[];
  readonly selectedChunkId: string | null;
  readonly reducedMotion: boolean;
  readonly onSelectDoc: (docId: string) => void;
}

export function DocViewer({
  index,
  doc,
  highlights,
  retrieved,
  selectedChunkId,
  reducedMotion,
  onSelectDoc,
}: DocViewerProps) {
  const scroller = useRef<HTMLDivElement | null>(null);
  const blocks = useMemo(() => parseDocBlocks(doc.body), [doc.body]);
  const selectedRange = useMemo(
    () => retrieved.find((r) => r.chunkId === selectedChunkId)?.range ?? index.chunkMap.get(selectedChunkId ?? '')?.span ?? null,
    [retrieved, selectedChunkId, index.chunkMap],
  );

  /* Bring what matters into view inside the viewer only: the page itself never scrolls. */
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const find = (selector: string): HTMLElement | null => box.querySelector<HTMLElement>(selector);
    const target =
      find('mark[data-active="true"]') ?? find('[data-selected="true"]') ?? find('mark') ?? find('[data-rank="1"]');
    const top = target ? target.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 72 : 0;
    box.scrollTo({ top: Math.max(0, top), behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [doc.id, highlights, selectedChunkId, reducedMotion]);

  const bestRank = (block: { start: number; end: number }): number | null => {
    const ranks = retrieved.filter((r) => overlaps(block, r.range)).map((r) => r.rank);
    return ranks.length ? Math.min(...ranks) : null;
  };

  return (
    <div className="gx-viewer">
      <div className="gx-viewer__bar">
        <label className="gx-viewer__pick">
          <span className="gx-label">Document</span>
          <select value={doc.id} onChange={(e) => onSelectDoc(e.target.value)} aria-label="Document shown in the viewer">
            {index.documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        </label>
        <p className="gx-viewer__legend" aria-hidden="true">
          <span className="gx-key gx-key--chunk" /> retrieved passage
          <span className="gx-key gx-key--cite" /> cited sentence
        </p>
      </div>
      <div
        ref={scroller}
        className="gx-doc"
        role="region"
        aria-label={`Source document: ${doc.title}`}
        tabIndex={0}
      >
        <header className="gx-doc__head">
          <p className="gx-doc__meta">
            <span className="gx-doc__dot" style={{ background: TYPE_COLOR[doc.type] }} aria-hidden="true" />
            {TYPE_LABEL[doc.type]} · {doc.department} · updated {doc.updated}
          </p>
          <h4 className="gx-doc__title">{doc.title}</h4>
        </header>
        <div className="gx-doc__body">
          {blocks.map((block) => {
            const rank = bestRank(block);
            const selected = selectedRange ? overlaps(block, selectedRange) : false;
            const content = block.runs.map((run) => (
              <Fragment key={run.start}>
                {splitRun(run, highlights).map((piece, i) => {
                  let node: ReactNode = piece.text;
                  if (piece.code) node = <code>{piece.text}</code>;
                  if (piece.strong) node = <strong>{node}</strong>;
                  return piece.highlight ? (
                    <mark
                      key={i}
                      data-cite={piece.highlight.cite}
                      data-active={piece.highlight.active}
                      title={`Cited as [${piece.highlight.cite}]`}
                    >
                      {node}
                    </mark>
                  ) : (
                    <Fragment key={i}>{node}</Fragment>
                  );
                })}
              </Fragment>
            ));
            const common = {
              'data-rank': rank ?? undefined,
              'data-selected': selected || undefined,
              className: `gx-doc__block gx-doc__block--${block.kind}`,
            };
            if (block.kind === 'h2' || block.kind === 'h3') {
              return block.kind === 'h2' ? (
                <h5 key={block.start} {...common}>
                  {content}
                </h5>
              ) : (
                <h6 key={block.start} {...common}>
                  {content}
                </h6>
              );
            }
            return block.kind === 'li' ? (
              <p key={block.start} {...common}>
                <span aria-hidden="true" className="gx-doc__bullet">
                  –
                </span>
                {content}
              </p>
            ) : (
              <p key={block.start} {...common}>
                {content}
              </p>
            );
          })}
        </div>
      </div>
    </div>
  );
}
