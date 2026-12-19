/**
 * Verified data for the Guidely case study, drawn from
 * https://github.com/hussainhht/Guidely (commit 1cd82f1, Dec 2026).
 * Deeper reports and test logs live in the repository.
 */

const REPO = 'https://github.com/hussainhht/Guidely';

export const GUIDELY_LINKS = {
  repo: REPO,
  docs: `${REPO}/tree/master/docs`,
  auditReport: `${REPO}/blob/master/AUDIT_READINESS_REPORT.md`,
  indexReport: `${REPO}/blob/master/INDEX_MANAGEMENT_REPORT.md`,
  benchmarkReport: `${REPO}/blob/master/docs/PHASE_05_BENCHMARK_RESULTS.md`,
} as const;

export const BUILD_PARTS = [
  {
    title: 'Incremental indexing',
    body: 'I fingerprint the text and indexing settings together. If neither changes, Guidely reuses the vectors. Separate collections keep embeddings from different models apart.',
  },
  {
    title: 'Comparing searches',
    body: 'Keyword search catches exact terms. Embeddings find related wording. I combine their rankings and built a comparison view to see when one method misses a useful passage.',
  },
  {
    title: 'Checking quotations',
    body: 'The model has to quote a retrieved passage. The backend checks the quotation against its source before the interface highlights it. Cloud inference requires an explicit choice.',
  },
] as const;

export interface ArchStep {
  id: string;
  name: string;
  tech: string;
  role: string;
  model?: boolean;
}

/** Verified request and indexing flow following backend/api, backend/indexing, backend/retrieval, and backend/rag. */
export const ARCH_STEPS: readonly ArchStep[] = [
  { id: 'ui', name: 'Workspace UI', tech: 'React', role: 'Send a question or compare searches.' },
  { id: 'api', name: 'API & contracts', tech: 'FastAPI', role: 'Select the search methods for this request.' },
  { id: 'index', name: 'Manifest & indexer', tech: 'Text ingestion', role: 'Split source documents into overlapping passages before search.' },
  { id: 'store', name: 'Vector & snapshot store', tech: 'ChromaDB', role: 'Store vectors separately for each embedding model.' },
  { id: 'retrieve', name: 'Hybrid retrieval', tech: 'BM25 + BGE-M3', role: 'Merge ranked matches from the selected indexes.' },
  { id: 'llm', name: 'Answer generation', tech: 'Qwen3 / Gemini', role: 'Draft an answer using the retrieved passages.', model: true },
  { id: 'grounding', name: 'Quote validator', tech: 'Python', role: 'Check each quote against its source passage.' },
  { id: 'evidence', name: 'Cited answer', tech: 'Evidence panel', role: 'Show the source or explain when evidence is missing.' },
];

export interface EffortPreset {
  id: 'low' | 'medium' | 'high' | 'x-high';
  label: string;
  subtitle: string;
  methods: readonly string[];
  cloud: boolean;
  retrievalAt3: string;
  latency: string;
  rankTrace: string;
  note: string;
}

export const EFFORT_PRESETS: readonly EffortPreset[] = [
  {
    id: 'low',
    label: 'Low',
    subtitle: 'Quick lexical match',
    methods: ['BM25'],
    cloud: false,
    retrievalAt3: '81.1% (107 / 132)',
    latency: '0.42 ms median CPU',
    rankTrace: 'BM25 ranks employee-handbook.md #1 (4.86) and trust-governance-standard.md #2 (4.27).',
    note: 'Sub-millisecond keyword search with zero neural RAM.',
  },
  {
    id: 'medium',
    label: 'Medium (Default)',
    subtitle: 'Balanced hybrid',
    methods: ['BM25', 'BGE-M3 Dense'],
    cloud: false,
    retrievalAt3: '89.4% (118 / 132)',
    latency: '332.8 ms median CPU',
    rankTrace: 'BGE-M3 Dense ranks trust-governance-standard.md #1 (0.91); RRF lifts it to #1 overall (0.03252).',
    note: 'Default Ask preset: +8.3 pp over BM25 with the highest Recall@5 (0.8573).',
  },
  {
    id: 'high',
    label: 'High',
    subtitle: '3-way local hybrid',
    methods: ['BM25', 'BGE-M3 Dense', 'BGE-M3 Sparse'],
    cloud: false,
    retrievalAt3: '91.7% (121 / 132)',
    latency: '680.2 ms median CPU',
    rankTrace: 'Shared single-pass BGE dense + learned sparse reinforces exact policy terms and semantic meaning.',
    note: 'Highest measured held-out Retrieval@3 on the 386-document enterprise corpus.',
  },
  {
    id: 'x-high',
    label: 'X-High',
    subtitle: 'Local + cloud dense',
    methods: ['BM25', 'BGE-M3 Dense', 'BGE-M3 Sparse', 'Gemini Dense'],
    cloud: true,
    retrievalAt3: 'Indexed live (quality unmeasured)',
    latency: '256-entry query cache',
    rankTrace: 'Adds 768d Gemini Embedding 2 in its own isolated collection after explicit cloud consent.',
    note: 'Sends query text to Google; all 415 enterprise chunks indexed in 22 API requests.',
  },
];

export interface BenchmarkRow {
  config: string;
  label: string;
  at3: number;
  at3Pct: number;
  mrr5: number;
  recall5: number;
  medianMs: number;
  p95Ms: number;
  highlight?: boolean;
  note: string;
}

/** Held-out enterprise benchmark (n = 132 answerable, AMD Ryzen 7 5700U CPU). */
export const BENCHMARKS: readonly BenchmarkRow[] = [
  {
    config: 'bm25',
    label: 'BM25 (Low)',
    at3: 107,
    at3Pct: 81.1,
    mrr5: 0.6994,
    recall5: 0.7765,
    medianMs: 0.42,
    p95Ms: 1.08,
    note: 'Clears 80% bar with zero neural memory.',
  },
  {
    config: 'bge',
    label: 'BGE-M3 Dense',
    at3: 106,
    at3Pct: 80.3,
    mrr5: 0.7625,
    recall5: 0.7639,
    medianMs: 342.77,
    p95Ms: 479.39,
    note: 'Stronger @1 than BM25 on paraphrases.',
  },
  {
    config: 'sparse',
    label: 'BGE-M3 Sparse',
    at3: 116,
    at3Pct: 87.9,
    mrr5: 0.8557,
    recall5: 0.8093,
    medianMs: 328.09,
    p95Ms: 559.09,
    note: 'Strongest single retriever (0.8557 MRR@5).',
  },
  {
    config: 'bge+bm25',
    label: 'BGE Dense + BM25 (Default)',
    at3: 118,
    at3Pct: 89.4,
    mrr5: 0.7823,
    recall5: 0.8573,
    medianMs: 332.79,
    p95Ms: 532.96,
    highlight: true,
    note: 'Default Medium preset; highest Recall@5.',
  },
  {
    config: 'bge+sparse',
    label: 'BGE Dense + Sparse',
    at3: 118,
    at3Pct: 89.4,
    mrr5: 0.8466,
    recall5: 0.851,
    medianMs: 648.37,
    p95Ms: 868.34,
    note: 'Ties Medium at @3 with higher MRR@5.',
  },
  {
    config: 'bge+sparse+bm25',
    label: '3-Way Hybrid (High)',
    at3: 121,
    at3Pct: 91.7,
    mrr5: 0.8556,
    recall5: 0.8561,
    medianMs: 680.23,
    p95Ms: 1100.7,
    highlight: true,
    note: 'Peak held-out Retrieval@3 (121 / 132).',
  },
  {
    config: 'bge+sparse+bm25+rerank',
    label: '3-Way + TinyBERT',
    at3: 115,
    at3Pct: 87.1,
    mrr5: 0.7908,
    recall5: 0.8321,
    medianMs: 812.65,
    p95Ms: 2137.08,
    note: 'Dropped hybrid @3 (-4.6 pp) and doubled p95; kept opt-in.',
  },
];

export const STACK: readonly { group: string; items: readonly string[] }[] = [
  { group: 'Frontend', items: ['React', 'TypeScript', 'Vite'] },
  { group: 'Backend', items: ['Python', 'FastAPI', 'Pydantic'] },
  { group: 'Retrieval & AI', items: ['BAAI/bge-m3', 'Ollama (Qwen3 4B)', 'Gemini API', 'TinyBERT'] },
  { group: 'Storage', items: ['ChromaDB', 'SQLite'] },
];

export const RESULTS = [
  { value: '91.7%', label: 'held-out enterprise Retrieval@3 across 132 answerable cases (3-way hybrid)' },
  { value: '100%', label: 'unchanged embedding reuse on repeat sync: 386 of 386 docs in 1.53 s (down from 1,586 s)' },
  { value: '386', label: 'active synthetic enterprise documents (415 chunks across 16 fictional departments)' },
  { value: '429 + 112', label: 'passing offline backend and frontend tests, plus a 480-run concurrency stress check' },
] as const;
