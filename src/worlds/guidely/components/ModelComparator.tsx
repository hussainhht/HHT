import { useEffect, useState } from 'react';
import { AI_MODELS, type ModelCategory } from '../data';

type Filter = 'all' | ModelCategory;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All Models (6)' },
  { id: 'embedding', label: 'Embedding Models (3)' },
  { id: 'local-llm', label: 'Local LLM (1)' },
  { id: 'cloud-llm', label: 'Cloud LLM (1)' },
  { id: 'reranker', label: 'Reranker (1)' },
];

export default function ModelComparator() {
  const [hydrated, setHydrated] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  useEffect(() => {
    setHydrated(true);
  }, []);

  const visible = filter === 'all' ? AI_MODELS : AI_MODELS.filter((m) => m.category === filter);

  return (
    <div className="gd-models" data-testid="model-comparator" data-hydrated={hydrated ? 'true' : 'false'}>
      <div className="gd-models__controls">
        <div className="gd-tablist" role="tablist" aria-label="Filter AI models by category">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`gd-tab ${filter === f.id ? 'is-active' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <p className="gd-models__policy t-mono">
          Runtime allowlist enforced server-side · Zero silent switching between local &amp; cloud providers
        </p>
      </div>

      <div className="gd-model-grid">
        {visible.map((model) => (
          <article className="gd-model-card" key={model.id}>
            <header className="gd-model-card__head">
              <div className="gd-model-card__badges">
                <span className="gd-pill">{model.categoryLabel}</span>
                <span
                  className={`gd-pill ${
                    model.evidenceStatus === 'measured'
                      ? 'gd-pill--ok'
                      : model.evidenceStatus === 'partial'
                        ? 'gd-pill--warn'
                        : ''
                  }`}
                >
                  {model.evidenceBadge}
                </span>
              </div>
              <h3>
                <code>{model.name}</code>
              </h3>
              <p className="gd-model-card__provider">{model.provider}</p>
            </header>

            <dl className="gd-model-specs">
              <div>
                <dt className="t-mono">Environment</dt>
                <dd>{model.environment}</dd>
              </div>
              <div>
                <dt className="t-mono">Parameters</dt>
                <dd>{model.parameters}</dd>
              </div>
              <div>
                <dt className="t-mono">Dimensions / Window</dt>
                <dd>{model.dimensions}</dd>
              </div>
              <div>
                <dt className="t-mono">Collection / ID</dt>
                <dd>
                  <code>{model.collectionOrId}</code>
                </dd>
              </div>
            </dl>

            <div className="gd-model-card__body">
              <p>
                <strong>Role:</strong> {model.purpose}
              </p>
              <p className="gd-model-eval">
                <span className="t-mono gd-kicker-sm">Recorded Evidence</span>
                {model.evaluationSummary}
              </p>
              <p className="gd-muted-text gd-model-note">{model.notes}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
