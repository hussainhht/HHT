import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import type { AskResult, RagIndex } from '@/lib/algorithms/rag';
import { makeScaler } from '@/lib/data/guidely-ui/map';
import { departmentColors, TYPE_COLOR, TYPE_LABEL } from '@/lib/data/guidely-ui/presets';
import { formatScore } from '@/lib/data/guidely-ui/stages';
import { Segmented } from './Segmented';

const W = 640;
const H = 420;

type ColorBy = 'type' | 'department';

interface PcaMapProps {
  readonly index: RagIndex;
  readonly result: AskResult | null;
  readonly showQuery: boolean;
  readonly showLinks: boolean;
  readonly selectedChunkId: string | null;
  readonly onSelectChunk: (chunkId: string) => void;
}

export function PcaMap({ index, result, showQuery, showLinks, selectedChunkId, onSelectChunk }: PcaMapProps) {
  const [colorBy, setColorBy] = useState<ColorBy>('type');
  const [hover, setHover] = useState<string | null>(null);
  const gridId = useId();

  const departments = useMemo(() => departmentColors(index.documents.map((d) => d.department)), [index.documents]);
  const query = result?.queryVector.point2D ?? null;

  const scale = useMemo(
    () => makeScaler(query ? [...index.chunkPoints2D, query] : index.chunkPoints2D, { width: W, height: H, padding: 34 }),
    [index.chunkPoints2D, query],
  );

  const ranks = useMemo(() => new Map((result?.retrieved ?? []).map((r) => [r.chunk.id, r])), [result]);
  const cited = useMemo(
    () => new Set(result?.answer.status === 'answered' ? result.answer.citations.map((c) => c.chunkId) : []),
    [result],
  );

  const colorOf = (chunkId: string): string => {
    const chunk = index.chunkMap.get(chunkId);
    if (!chunk) return '#5B6270';
    return colorBy === 'type' ? TYPE_COLOR[chunk.docType] : (departments[chunk.department] ?? '#5B6270');
  };

  const queryPos = query ? scale(query) : null;
  const hovered = hover ? index.chunkMap.get(hover) : undefined;
  const [pc1, pc2] = index.stats.pcaExplainedVarianceRatio;

  const legend =
    colorBy === 'type'
      ? (Object.keys(TYPE_COLOR) as (keyof typeof TYPE_COLOR)[]).map((t) => ({ key: t, label: TYPE_LABEL[t], color: TYPE_COLOR[t] }))
      : Object.entries(departments).map(([name, color]) => ({ key: name, label: name, color }));

  return (
    <div className="gx-map">
      <div className="gx-map__bar">
        <Segmented<ColorBy>
          label="Colour points by"
          value={colorBy}
          onChange={setColorBy}
          className="gx-seg gx-seg--small"
          optionClassName="gx-seg__btn"
          options={[
            { id: 'type', label: 'Document type' },
            { id: 'department', label: 'Department' },
          ]}
        />
        <p className="gx-map__variance gx-mono">
          PC1 {(pc1 * 100).toFixed(1)}% · PC2 {(pc2 * 100).toFixed(1)}% of variance
        </p>
      </div>
      <svg
        className="gx-map__svg"
        viewBox={`0 0 ${W} ${H}`}
        role="group"
        aria-label={`Two-dimensional PCA map of ${index.chunks.length} chunk vectors${query ? ', with the question placed among them' : ''}. The ranked table lists the same hits.`}
      >
        <defs>
          <pattern id={gridId} width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#D9D5CC" strokeWidth="1" />
          </pattern>
        </defs>
        <rect x="0" y="0" width={W} height={H} fill="#FFFFFF" />
        <rect x="0" y="0" width={W} height={H} fill={`url(#${gridId})`} opacity="0.6" />

        {showLinks && queryPos
          ? (result?.retrieved ?? []).map((item) => {
              const p = index.chunkPoints2D.find((c) => c.id === item.chunk.id);
              if (!p) return null;
              const to = scale(p);
              return (
                <line
                  key={item.chunk.id}
                  x1={queryPos.x}
                  y1={queryPos.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="#2F5BEA"
                  strokeWidth={1 + item.score * 2.5}
                  strokeOpacity={0.35 + Math.min(0.5, item.score)}
                  strokeLinecap="round"
                  strokeDasharray={item.rank > 1 ? '5 4' : undefined}
                />
              );
            })
          : null}

        {index.chunkPoints2D.map((point) => {
          const s = scale(point);
          const hit = showLinks ? ranks.get(point.id) : undefined;
          const isCited = showLinks && cited.has(point.id);
          const isSelected = selectedChunkId === point.id;
          return (
            <g key={point.id} transform={`translate(${s.x} ${s.y})`}>
              {isCited ? <circle r="11" fill="none" stroke="#F2C14E" strokeWidth="3" /> : null}
              {isSelected ? <circle r="14" fill="none" stroke="#15171C" strokeWidth="1.5" strokeDasharray="3 3" /> : null}
              <circle
                r={hit ? 6.5 : 4.2}
                fill={colorOf(point.id)}
                fillOpacity={hit ? 1 : showLinks && ranks.size > 0 ? 0.42 : 0.72}
                stroke="#FFFFFF"
                strokeWidth="1.2"
                onPointerEnter={() => setHover(point.id)}
                onPointerLeave={() => setHover(null)}
                {...(hit
                  ? {
                      role: 'button',
                      tabIndex: 0,
                      'aria-label': `Rank ${hit.rank}, ${hit.chunk.docTitle}, ${hit.chunk.heading}. Score ${formatScore(hit.score)}. Open in viewer.`,
                      onFocus: () => setHover(point.id),
                      onBlur: () => setHover(null),
                      onClick: () => onSelectChunk(point.id),
                      onKeyDown: (e: KeyboardEvent) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectChunk(point.id);
                        }
                      },
                      className: 'gx-map__hit',
                    }
                  : { 'aria-hidden': true, onClick: () => onSelectChunk(point.id) })}
              />
              {hit ? (
                <text y="-12" textAnchor="middle" className="gx-map__rank" aria-hidden="true">
                  {hit.rank}
                </text>
              ) : null}
            </g>
          );
        })}

        {showQuery && queryPos ? (
          <g transform={`translate(${queryPos.x} ${queryPos.y})`} aria-hidden="true" className="gx-map__query">
            <path d="M0 -11 L11 0 L0 11 L-11 0 Z" fill="#15171C" stroke="#F3F1EC" strokeWidth="2" />
            <text
              x={queryPos.x > W - 130 ? -17 : 17}
              y="22"
              textAnchor={queryPos.x > W - 130 ? 'end' : 'start'}
              className="gx-map__label"
            >
              question
            </text>
          </g>
        ) : null}
      </svg>
      <p className="gx-map__caption" aria-hidden="true">
        {hovered ? (
          <>
            <strong>{hovered.docTitle}</strong> · {hovered.heading}
          </>
        ) : (
          'Hover a point. Larger points are the retrieved chunks, gold rings are cited.'
        )}
      </p>
      <ul className="gx-legend" aria-label="Colour key">
        {legend.map((item) => (
          <li key={item.key}>
            <span className="gx-legend__dot" style={{ background: item.color }} aria-hidden="true" />
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
