import { useEffect, useMemo, useState } from 'react';
import { EFFORT_PRESETS, PIPELINE_STAGES, type PipelineStage } from '../data';

type Phase = 'indexing' | 'retrieval';

export default function RagPipelineVisualizer() {
  const [hydrated, setHydrated] = useState(false);
  const [phase, setPhase] = useState<Phase>('indexing');
  const [stageIndex, setStageIndex] = useState(0);
  useEffect(() => {
    setHydrated(true);
  }, []);

  const stages = useMemo(
    () => PIPELINE_STAGES.filter((s) => s.phase === phase),
    [phase],
  );
  const current: PipelineStage = stages[stageIndex] ?? stages[0]!;

  const switchPhase = (next: Phase) => {
    setPhase(next);
    setStageIndex(0);
  };

  return (
    <div className="gd-pipeline" data-testid="rag-pipeline" data-hydrated={hydrated ? 'true' : 'false'}>
      <div className="gd-pipeline__top">
        <div className="gd-tablist" role="tablist" aria-label="RAG pipeline workflow">
          <button
            type="button"
            role="tab"
            aria-selected={phase === 'indexing'}
            className={`gd-tab ${phase === 'indexing' ? 'is-active' : ''}`}
            onClick={() => switchPhase('indexing')}
          >
            1. Indexing Workflow (7 stages)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={phase === 'retrieval'}
            className={`gd-tab ${phase === 'retrieval' ? 'is-active' : ''}`}
            onClick={() => switchPhase('retrieval')}
          >
            2. Retrieval &amp; Generation Workflow (6 stages)
          </button>
        </div>

        <div className="gd-pipeline__nav">
          <button
            type="button"
            className="gd-btn-ghost"
            onClick={() => setStageIndex((i) => Math.max(0, i - 1))}
            disabled={stageIndex === 0}
          >
            ← Prev stage
          </button>
          <span className="t-mono gd-muted-text">
            Stage {stageIndex + 1} / {stages.length}
          </span>
          <button
            type="button"
            className="gd-btn-ghost"
            onClick={() => setStageIndex((i) => Math.min(stages.length - 1, i + 1))}
            disabled={stageIndex === stages.length - 1}
          >
            Next stage →
          </button>
        </div>
      </div>

      {/* Horizontal / scrollable flow track */}
      <ol className="gd-flow-track" role="list" aria-label={`${phase} stages`}>
        {stages.map((stage, idx) => {
          const isActive = idx === stageIndex;
          const isDone = idx < stageIndex;
          return (
            <li key={stage.id} className="gd-flow-node">
              <button
                type="button"
                className={`gd-flow-btn ${isActive ? 'is-active' : ''} ${isDone ? 'is-done' : ''}`}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => setStageIndex(idx)}
              >
                <span className="gd-flow-num t-mono">
                  {String(stage.step).padStart(2, '0')}
                </span>
                <span className="gd-flow-name">{stage.title}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Active stage detail card */}
      <div className="gd-stage-panel" aria-live="polite" data-testid="pipeline-stage-detail">
        <div className="gd-stage-panel__main">
          <div className="gd-stage-panel__meta">
            <span className="gd-pill gd-pill--accent">
              {phase === 'indexing' ? 'INDEXING' : 'RETRIEVAL & RAG'} · STEP {current.step}
            </span>
            <code className="gd-file-chip">{current.module}</code>
          </div>
          <h3>{current.title}</h3>
          <p className="gd-stage-panel__summary">{current.summary}</p>
          <p className="gd-muted-text">{current.detail}</p>
        </div>

        <div className="gd-stage-panel__io">
          <div className="gd-io-box">
            <span className="t-mono gd-kicker-sm">Input</span>
            <code>{current.exampleIn}</code>
          </div>
          <div className="gd-io-arrow t-mono" aria-hidden="true">↓</div>
          <div className="gd-io-box gd-io-box--out">
            <span className="t-mono gd-kicker-sm">Output</span>
            <code>{current.exampleOut}</code>
          </div>
        </div>
      </div>

      {/* Effort presets matrix — shows how Ask controls retrieval depth independently */}
      <div className="gd-effort-strip">
        <div className="gd-effort-strip__head">
          <h4>Ask Retrieval Effort Presets</h4>
          <p className="gd-muted-text">
            Controlled independently of the answer model via <code>backend/api/schemas.py</code>.
          </p>
        </div>
        <div className="gd-effort-grid">
          {EFFORT_PRESETS.map((preset) => (
            <div className={`gd-effort-card ${preset.id === 'medium' ? 'is-default' : ''}`} key={preset.id}>
              <div className="gd-effort-card__top">
                <strong>{preset.label}</strong>
                <span className={`gd-pill ${preset.cloud ? 'gd-pill--warn' : 'gd-pill--ok'}`}>
                  {preset.cloud ? 'Cloud query' : '100% Local'}
                </span>
              </div>
              <span className="t-mono gd-muted-text">{preset.subtitle}</span>
              <div className="gd-file-chips">
                {preset.methods.map((m) => (
                  <span className="gd-method-tag t-mono" key={m}>{m}</span>
                ))}
              </div>
              <p className="gd-effort-card__note">{preset.note}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
