import { useEffect, useState } from 'react';
import {
  AUDIT_TARGETS,
  ENTERPRISE_RETRIEVAL_BENCHMARKS,
  LIVE_GENERATION_RUNS,
} from '../data';

type MetricView = 'at3' | 'mrr5' | 'latency';

export default function EvaluationCharts() {
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<MetricView>('at3');
  useEffect(() => {
    setHydrated(true);
  }, []);

  const maxLatency = Math.max(...ENTERPRISE_RETRIEVAL_BENCHMARKS.map((r) => r.p95Ms));

  return (
    <div className="gd-eval" data-testid="evaluation-charts" data-hydrated={hydrated ? 'true' : 'false'}>
      {/* 1. Interactive 7-configuration enterprise retrieval benchmark */}
      <section className="gd-eval-panel" aria-labelledby="gd-eval-retrieval-h">
        <div className="gd-eval-panel__head">
          <div>
            <span className="t-mono gd-kicker-sm">HELD-OUT ENTERPRISE BENCHMARK · N = 132 ANSWERABLE (+ 16 UNANSWERABLE)</span>
            <h3 id="gd-eval-retrieval-h">Seven-Configuration Retrieval Comparison</h3>
            <p className="gd-muted-text">
              Measured offline on AMD Ryzen 7 5700U CPU (386 active docs / 415 chunks). Every unfiltered retriever returned hits for all 16/16 unanswerable questions—confirming hits alone never prove answerability.
            </p>
          </div>
          <div className="gd-tablist" role="tablist" aria-label="Benchmark chart metric">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'at3'}
              className={`gd-tab ${view === 'at3' ? 'is-active' : ''}`}
              onClick={() => setView('at3')}
            >
              Retrieval@3 (%)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'mrr5'}
              className={`gd-tab ${view === 'mrr5' ? 'is-active' : ''}`}
              onClick={() => setView('mrr5')}
            >
              MRR@5 &amp; Recall@5
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'latency'}
              className={`gd-tab ${view === 'latency' ? 'is-active' : ''}`}
              onClick={() => setView('latency')}
            >
              CPU Latency (ms)
            </button>
          </div>
        </div>

        <div className="gd-bar-chart" role="region" aria-label="Enterprise retrieval benchmark chart">
          {view === 'at3' && (
            <div className="gd-target-marker t-mono" style={{ left: '80%' }} aria-hidden="true">
              <span>80% target</span>
            </div>
          )}
          {ENTERPRISE_RETRIEVAL_BENCHMARKS.map((row) => {
            let widthPct = row.at3Pct;
            let valueText = `${row.at3Pct.toFixed(1)}% (${row.at3}/132)`;
            let secondary = `@1: ${row.at1} · @5: ${row.at5}`;

            if (view === 'mrr5') {
              widthPct = row.mrr5 * 100;
              valueText = `MRR ${row.mrr5.toFixed(4)}`;
              secondary = `Recall@5: ${row.recall5.toFixed(4)}`;
            } else if (view === 'latency') {
              widthPct = Math.max(1.5, (row.medianMs / maxLatency) * 100);
              valueText = `${row.medianMs.toFixed(2)} ms median`;
              secondary = `p95: ${row.p95Ms.toFixed(2)} ms`;
            }

            return (
              <div className={`gd-bar-row ${row.highlight ? 'is-highlight' : ''}`} key={row.config}>
                <div className="gd-bar-row__label">
                  <strong>{row.label}</strong>
                  <span className="t-mono gd-muted-text">{row.note}</span>
                </div>
                <div className="gd-bar-row__track">
                  <div
                    className={`gd-bar-row__fill ${view === 'latency' ? 'is-latency' : ''}`}
                    style={{ width: `${Math.min(100, widthPct)}%` }}
                  />
                </div>
                <div className="gd-bar-row__val t-mono">
                  <strong>{valueText}</strong>
                  <span className="gd-muted-text">{secondary}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Mandatory audit targets: Met vs Missed vs Unverified */}
      <section className="gd-eval-panel" aria-labelledby="gd-eval-targets-h">
        <div className="gd-eval-panel__head">
          <div>
            <span className="t-mono gd-kicker-sm">AUDIT READINESS SCORECARD · 17 DEC 2026</span>
            <h3 id="gd-eval-targets-h">Achieved, Missed &amp; Open Evaluation Targets</h3>
            <p className="gd-muted-text">
              29 mandatory audit checks passed, 3 partial, 0 hard failures on core functionality, 5 unverified/oral. Full end-to-end latency targets were missed due to external LLM inference latency; human grading worksheets remain open.
            </p>
          </div>
        </div>

        <div className="gd-table-scroll" role="region" aria-label="Mandatory targets table" tabIndex={0}>
          <table className="gd-table">
            <thead>
              <tr>
                <th scope="col">Metric</th>
                <th scope="col">Target</th>
                <th scope="col">Measured Result</th>
                <th scope="col">Assessment</th>
              </tr>
            </thead>
            <tbody>
              {AUDIT_TARGETS.map((row) => (
                <tr key={row.metric}>
                  <th scope="row">{row.metric}</th>
                  <td className="t-mono">{row.target}</td>
                  <td>{row.result}</td>
                  <td>
                    <span
                      className={`gd-pill ${
                        row.status === 'met'
                          ? 'gd-pill--ok'
                          : row.status === 'missed'
                            ? 'gd-pill--danger'
                            : 'gd-pill--warn'
                      }`}
                    >
                      {row.statusLabel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Live generation & unanswerable question handling */}
      <section className="gd-eval-panel" aria-labelledby="gd-eval-live-h">
        <div className="gd-eval-panel__head">
          <div>
            <span className="t-mono gd-kicker-sm">END-TO-END RAG &amp; ABSTENTION RUNS</span>
            <h3 id="gd-eval-live-h">Answer Quality, Unanswerable Handling &amp; Latency</h3>
            <p className="gd-muted-text">
              Across recorded Gemini live runs, every unanswerable prompt abstained cleanly (5/5 sample, 4/4 enterprise, 0 false accepts) and 100% of emitted citations passed verbatim provenance validation—while strict grounding intentionally rejected derived arithmetic and loose paraphrases.
            </p>
          </div>
        </div>

        <div className="gd-live-grid">
          {LIVE_GENERATION_RUNS.map((item) => (
            <article className="gd-live-card" key={item.run}>
              <header>
                <h4>{item.run}</h4>
                <code className="gd-file-chip">{item.config}</code>
              </header>
              <dl className="gd-live-dl">
                <div>
                  <dt className="t-mono">Answerable</dt>
                  <dd>{item.answerable}</dd>
                </div>
                <div>
                  <dt className="t-mono">Unanswerable</dt>
                  <dd>{item.unanswerable}</dd>
                </div>
                <div>
                  <dt className="t-mono">Citations</dt>
                  <dd>{item.citations}</dd>
                </div>
                <div>
                  <dt className="t-mono">Warm Latency</dt>
                  <dd className="t-mono">{item.latency}</dd>
                </div>
              </dl>
              <p className="gd-muted-text gd-live-takeaway">{item.takeaway}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
