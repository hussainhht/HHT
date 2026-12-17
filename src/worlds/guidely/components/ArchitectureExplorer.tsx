import { useEffect, useState } from 'react';
import { ARCH_NODES, type ArchNode } from '../data';

interface NodePos {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const LAYOUT: NodePos[] = [
  { id: 'frontend', x: 30, y: 24, w: 220, h: 74 },
  { id: 'api', x: 310, y: 24, w: 240, h: 74 },
  { id: 'eval', x: 610, y: 24, w: 230, h: 74 },

  { id: 'kb', x: 30, y: 156, w: 220, h: 78 },
  { id: 'indexer', x: 310, y: 156, w: 240, h: 78 },
  { id: 'embeddings', x: 610, y: 156, w: 230, h: 78 },

  { id: 'vector-store', x: 30, y: 294, w: 240, h: 78 },
  { id: 'retrieval', x: 320, y: 294, w: 240, h: 78 },
  { id: 'rag', x: 610, y: 294, w: 230, h: 78 },
];

const EDGES: { from: string; to: string; label: string }[] = [
  { from: 'frontend', to: 'api', label: 'HTTP / JSON' },
  { from: 'api', to: 'kb', label: 'Upload / Edit' },
  { from: 'kb', to: 'indexer', label: 'Active files' },
  { from: 'indexer', to: 'embeddings', label: 'Missing chunks' },
  { from: 'embeddings', to: 'vector-store', label: 'Dense / Sparse' },
  { from: 'indexer', to: 'vector-store', label: 'index.json' },
  { from: 'vector-store', to: 'retrieval', label: 'HNSW + Index' },
  { from: 'api', to: 'retrieval', label: 'Search query' },
  { from: 'retrieval', to: 'rag', label: 'Top-K hits' },
  { from: 'rag', to: 'api', label: 'Cited answer' },
  { from: 'eval', to: 'api', label: 'HTTP eval' },
  { from: 'eval', to: 'retrieval', label: 'Benchmarks' },
];

const POS_BY_ID = Object.fromEntries(LAYOUT.map((p) => [p.id, p]));

function centerOf(id: string) {
  const p = POS_BY_ID[id]!;
  return { cx: p.x + p.w / 2, cy: p.y + p.h / 2 };
}

export default function ArchitectureExplorer() {
  const [hydrated, setHydrated] = useState(false);
  const [selectedId, setSelectedId] = useState<string>('retrieval');
  useEffect(() => {
    setHydrated(true);
  }, []);
  const selected: ArchNode = ARCH_NODES.find((n) => n.id === selectedId) ?? ARCH_NODES[0]!;

  const connectedIds = new Set<string>([
    selected.id,
    ...selected.connectsTo,
    ...ARCH_NODES.filter((n) => n.connectsTo.includes(selected.id)).map((n) => n.id),
  ]);

  return (
    <div className="gd-arch" data-testid="architecture-explorer" data-hydrated={hydrated ? 'true' : 'false'}>
      <div className="gd-arch__canvas-wrap">
        <div className="gd-arch__legend t-mono">
          <span>Select any component below or in the diagram to inspect its responsibilities</span>
          <span className="gd-arch__legend-key">
            <i className="gd-dot gd-dot--active" aria-hidden="true" /> Selected
            <i className="gd-dot gd-dot--link" aria-hidden="true" /> Connected
          </span>
        </div>

        <svg
          className="gd-arch__svg"
          viewBox="0 0 870 398"
          aria-hidden="true"
        >
          <defs>
            <marker id="gd-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="currentColor" />
            </marker>
          </defs>

          {/* Subtle layer bands */}
          <rect x="12" y="10" width="846" height="104" rx="8" className="gd-arch__band" />
          <text x="24" y="106" className="gd-arch__band-label">CLIENT · API · EVALUATION</text>

          <rect x="12" y="140" width="846" height="110" rx="8" className="gd-arch__band" />
          <text x="24" y="242" className="gd-arch__band-label">INGESTION · INDEXING · EMBEDDING PROVIDERS</text>

          <rect x="12" y="276" width="846" height="112" rx="8" className="gd-arch__band" />
          <text x="24" y="380" className="gd-arch__band-label">STORAGE · HYBRID RETRIEVAL · GROUNDED GENERATION</text>

          {/* Edges */}
          {EDGES.map((edge) => {
            const a = centerOf(edge.from);
            const b = centerOf(edge.to);
            const active = edge.from === selected.id || edge.to === selected.id;
            const mx = (a.cx + b.cx) / 2;
            const my = (a.cy + b.cy) / 2;
            return (
              <g
                key={`${edge.from}-${edge.to}`}
                className={active ? 'gd-arch__edge is-active' : 'gd-arch__edge'}
              >
                <line x1={a.cx} y1={a.cy} x2={b.cx} y2={b.cy} markerEnd="url(#gd-arrow)" />
                {active && (
                  <g transform={`translate(${mx}, ${my})`}>
                    <rect x="-52" y="-10" width="104" height="20" rx="4" className="gd-arch__edge-bg" />
                    <text textAnchor="middle" dy="3.5" className="gd-arch__edge-label">
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {LAYOUT.map((pos) => {
            const node = ARCH_NODES.find((n) => n.id === pos.id)!;
            const isSelected = node.id === selected.id;
            const isConnected = connectedIds.has(node.id);
            return (
              <g
                key={node.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                className={`gd-arch__node ${isSelected ? 'is-selected' : isConnected ? 'is-connected' : ''}`}
                onClick={() => setSelectedId(node.id)}
              >
                <rect width={pos.w} height={pos.h} rx="8" />
                <text x="14" y="28" className="gd-arch__node-title">
                  {node.title.length > 29 ? `${node.title.slice(0, 27)}…` : node.title}
                </text>
                <text x="14" y="49" className="gd-arch__node-sub">
                  {node.short.length > 36 ? `${node.short.slice(0, 34)}…` : node.short}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Mobile / keyboard-friendly quick-select strip */}
        <div className="gd-arch__pills" role="group" aria-label="Select architecture component">
          {ARCH_NODES.map((node) => (
            <button
              key={node.id}
              type="button"
              className={`gd-chip-btn ${node.id === selected.id ? 'is-active' : ''}`}
              aria-pressed={node.id === selected.id}
              onClick={() => setSelectedId(node.id)}
            >
              {node.title}
            </button>
          ))}
        </div>
      </div>

      <aside className="gd-arch__inspector" aria-live="polite" data-testid="arch-inspector">
        <div className="gd-arch__inspector-head">
          <span className="gd-pill gd-pill--accent">{selected.layer.toUpperCase()} LAYER</span>
          <h3>{selected.title}</h3>
          <p className="gd-muted-text">{selected.summary}</p>
        </div>

        <div className="gd-arch__inspector-body">
          <h4 className="t-mono gd-kicker-sm">Responsibilities</h4>
          <ul className="gd-bullet-list">
            {selected.responsibilities.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          <h4 className="t-mono gd-kicker-sm">Key source modules</h4>
          <div className="gd-file-chips">
            {selected.files.map((file) => (
              <code className="gd-file-chip" key={file}>
                {file}
              </code>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
