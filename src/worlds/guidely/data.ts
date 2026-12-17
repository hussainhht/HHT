/**
 * Verified engineering data for Guidely, extracted directly from
 * https://github.com/hussainhht/Guidely (commit 1cd82f1, Dec 2026).
 *
 * Every metric, model, benchmark, limitation, and code excerpt reflects
 * recorded repository evidence. Unverified or missed targets are labelled explicitly.
 */

export const GUIDELY_LINKS = {
  repo: 'https://github.com/hussainhht/Guidely',
  readme: 'https://github.com/hussainhht/Guidely/blob/master/Readme.md',
  docs: 'https://github.com/hussainhht/Guidely/tree/master/docs',
  requirements: 'https://github.com/hussainhht/Guidely/blob/master/docs/PROJECT_REQUIREMENTS.md',
  auditReport: 'https://github.com/hussainhht/Guidely/blob/master/AUDIT_READINESS_REPORT.md',
  indexReport: 'https://github.com/hussainhht/Guidely/blob/master/INDEX_MANAGEMENT_REPORT.md',
  phase8Report: 'https://github.com/hussainhht/Guidely/blob/master/docs/PHASE_08_FINAL_REPORT.md',
  benchmarkReport: 'https://github.com/hussainhht/Guidely/blob/master/docs/PHASE_05_BENCHMARK_RESULTS.md',
  geminiFixReport: 'https://github.com/hussainhht/Guidely/blob/master/GEMINI_API_FIX_REPORT.md',
} as const;

export interface HeroStat {
  value: string;
  label: string;
  detail: string;
}

export const HERO_STATS: readonly HeroStat[] = [
  {
    value: '91.7%',
    label: 'Enterprise Retrieval@3',
    detail: '121 / 132 held-out answerable cases (BGE Dense + Sparse + BM25)',
  },
  {
    value: '386',
    label: 'Active Enterprise Docs',
    detail: '415 indexed chunks across 16 synthetic departments (395 total KB files)',
  },
  {
    value: '100%',
    label: 'Unchanged Vector Reuse',
    detail: 'Repeat sync: 386 / 386 unchanged in 1.53 s, 0 new embeddings',
  },
  {
    value: '429',
    label: 'Passing Backend Tests',
    detail: 'Plus 112 frontend Vitest checks & 480-run concurrency stress verification',
  },
];

/* ───────────── Dr. Hussain AI Technologies (Synthetic Enterprise KB) ───────────── */

export interface CompanyMetric {
  label: string;
  value: string;
  note: string;
}

export const COMPANY_PROFILE = {
  name: 'Dr. Hussain AI Technologies',
  brand: 'Dr. Hussain AI',
  headquarters: 'Manama, Kingdom of Bahrain',
  formationDate: '12 January 2026',
  referenceDate: '1 December 2026',
  currency: 'BHD',
  slogan: 'Intelligence. Innovation. Impact.',
  packagedFiles: 454,
  packagedBytes: '2.44 MB',
} as const;

export const COMPANY_METRICS: readonly CompanyMetric[] = [
  { label: 'Employees', value: '120', note: 'Active Bahraini staff profiles across 16 departments' },
  { label: 'Departments & Teams', value: '16', note: 'Each mapped to a head, team record, and source doc' },
  { label: 'Fictional Products', value: '8', note: 'HussainGPT, Vision, Voice, Embed, Studio, Enterprise, Cloud, Guard' },
  { label: 'Internal Projects', value: '24', note: 'e.g. Saffron Context (PRJ-001) on cited generation budgets' },
  { label: 'Customers & Contracts', value: '25', note: '25 enterprise accounts and 25 recurring contracts' },
  { label: 'KB Markdown Files', value: '395', note: '386 Active allowlisted + 9 archived historical revisions' },
  { label: 'Evaluation Questions', value: '200', note: '180 answerable + 20 unanswerable (185 active current set)' },
  { label: 'Tickets & Incidents', value: '50 / 15', note: '50 support tickets (26 resolved, 12 monitoring, 12 open) & 15 incidents' },
  { label: 'Comms & Activities', value: '88', note: '48 internal emails, 25 meetings, and 15 company events' },
  { label: 'Exact Cited Excerpts', value: '298', note: 'Gold source spans paired with ground-truth answers' },
];

export interface DepartmentStat {
  id: string;
  name: string;
  headcount: number;
}

export const DEPARTMENTS: readonly DepartmentStat[] = [
  { id: 'DEPT-004', name: 'Software Engineering', headcount: 15 },
  { id: 'DEPT-002', name: 'AI Research & Applied Science', headcount: 14 },
  { id: 'DEPT-003', name: 'Machine Learning Engineering', headcount: 11 },
  { id: 'DEPT-005', name: 'Data Science & Engineering', headcount: 10 },
  { id: 'DEPT-006', name: 'Cloud Infrastructure & MLOps', headcount: 8 },
  { id: 'DEPT-008', name: 'Product Management & Design', headcount: 8 },
  { id: 'DEPT-009', name: 'Quality Assurance & Testing', headcount: 8 },
  { id: 'DEPT-007', name: 'Cybersecurity & AI Safety', headcount: 7 },
  { id: 'DEPT-015', name: 'Customer Success & Support', headcount: 7 },
  { id: 'DEPT-011', name: 'Finance & Administration', headcount: 6 },
  { id: 'DEPT-013', name: 'Sales & Business Development', headcount: 6 },
  { id: 'DEPT-010', name: 'Human Resources', headcount: 5 },
  { id: 'DEPT-001', name: 'Executive Leadership', headcount: 4 },
  { id: 'DEPT-012', name: 'Legal & Compliance', headcount: 4 },
  { id: 'DEPT-014', name: 'Marketing & Communications', headcount: 4 },
  { id: 'DEPT-016', name: 'Business Operations & IT', headcount: 3 },
];

export interface EvalCategoryStat {
  category: string;
  count: number;
  purpose: string;
}

export const EVAL_QUESTION_CATEGORIES: readonly EvalCategoryStat[] = [
  { category: 'Direct factual', count: 40, purpose: 'Single-document exact lookup (deadlines, rules, IDs)' },
  { category: 'Multi-document', count: 40, purpose: 'Synthesis across policies, projects, and org records' },
  { category: 'Semantic paraphrase', count: 35, purpose: 'Meaning matches with minimal lexical overlap' },
  { category: 'Temporal', count: 20, purpose: 'Dates, schedules, recertification and renewal windows' },
  { category: 'Unanswerable', count: 20, purpose: 'Abstention probes where corpus lacks supporting evidence' },
  { category: 'Policy version', count: 15, purpose: 'Active vs superseded policy revision boundaries' },
  { category: 'Numerical', count: 15, purpose: 'Budgets, pricing (BHD), SLA counts, and calculations' },
  { category: 'Disambiguation', count: 15, purpose: 'Distinguishing similarly named teams, products, or clauses' },
];

export interface SyntheticProduct {
  id: string;
  name: string;
  domain: string;
  capability: string;
  version: string;
}

export const SYNTHETIC_PRODUCTS: readonly SyntheticProduct[] = [
  { id: 'PROD-001', name: 'HussainGPT', domain: 'Generation', version: '1.2.0', capability: 'Grounded summaries and tagged JSON' },
  { id: 'PROD-002', name: 'Hussain Vision', domain: 'Multimodal', version: '1.1.0', capability: 'Document and industrial image triage' },
  { id: 'PROD-003', name: 'Hussain Voice', domain: 'Speech', version: '1.0.0', capability: 'Asynchronous transcription and synthesis' },
  { id: 'PROD-004', name: 'Hussain Embed', domain: 'Retrieval', version: '1.2.0', capability: 'Paragraph indexing and multilingual similarity' },
  { id: 'PROD-005', name: 'Hussain Studio', domain: 'Tooling', version: '1.1.0', capability: 'Versioned workflow authoring and connectors' },
  { id: 'PROD-006', name: 'Hussain Enterprise', domain: 'Knowledge', version: '1.2.0', capability: 'Source-cited answers with access filtering' },
  { id: 'PROD-007', name: 'Hussain Cloud', domain: 'Hosting', version: '1.1.0', capability: 'Regional managed inference and async jobs' },
  { id: 'PROD-008', name: 'Hussain Guard', domain: 'Moderation', version: '1.1.0', capability: 'Risk labels and moderation decision traces' },
];

export const CORPUS_CLASSIFICATIONS = [
  { label: 'Internal', count: 269, note: 'Visible in Documents UI & indexed' },
  { label: 'Confidential', count: 110, note: 'Visible in Documents UI & indexed' },
  { label: 'Restricted', count: 7, note: 'Hidden in Documents UI (379 rows), still in recorded 386-doc index (not auth)' },
] as const;

/* ───────────── Interactive System Architecture ───────────── */

export interface ArchNode {
  id: string;
  layer: 'client' | 'api' | 'indexing' | 'storage' | 'retrieval' | 'generation' | 'eval';
  title: string;
  short: string;
  files: string[];
  summary: string;
  responsibilities: string[];
  connectsTo: string[];
}

export const ARCH_NODES: readonly ArchNode[] = [
  {
    id: 'frontend',
    layer: 'client',
    title: 'React 19 / Vite 8 Frontend',
    short: 'Ask · Lab · Documents · Settings',
    files: ['frontend/src/App.tsx', 'frontend/src/ask/Ask.tsx', 'frontend/src/lab/Lab.tsx', 'frontend/src/documents/Documents.tsx'],
    summary: 'Four focused views built with TypeScript, custom dark/light tokens, and client-side answer verification.',
    responsibilities: [
      'Ask composer with independent Retrieval Effort (Low / Medium / High / X-High) and Generation Model pickers.',
      'Evidence drawer that highlights exact verbatim quotes inside their original chunks.',
      'Retrieval Lab for inspecting per-method scores, rank evolution, and side-by-side A/B configuration diffs.',
      'Documents & Index Management UI for uploading, editing with version checks, and monitoring per-method coverage.',
    ],
    connectsTo: ['api'],
  },
  {
    id: 'api',
    layer: 'api',
    title: 'FastAPI & Pydantic Contracts',
    short: 'HTTP routes · Error taxonomy · Metrics',
    files: ['backend/main.py', 'backend/api/schemas.py', 'backend/api/documents.py', 'backend/api/errors.py', 'backend/api/observability.py'],
    summary: 'Typed HTTP layer isolating storage workers, bounded retrieval execution, generation admission, and operational telemetry.',
    responsibilities: [
      'Exposes /api/search, /api/retrieve, /api/models, /api/documents/*, /health, and /metrics.',
      'Resolves Ask effort presets server-side and rejects ambiguous preset + explicit config payloads (HTTP 422).',
      'Maps every failure into structured JSON codes (404 no evidence, 409 edit conflict, 422 validation, 429 quota, 502 grounding, 503 unavailable, 504 timeout).',
      'Tracks request counts, median/p95 latencies, and error codes without calling any external model.',
    ],
    connectsTo: ['kb', 'retrieval', 'rag'],
  },
  {
    id: 'kb',
    layer: 'indexing',
    title: 'Enterprise Knowledge Base & Watcher',
    short: 'Allowlist manifest · Uploads · 60s sync',
    files: ['backend/indexing/loader.py', 'backend/documents/library.py', 'backend/documents/indexer.py'],
    summary: 'Manages active Markdown/text files with path-traversal guards, optimistic version checks, and background indexing.',
    responsibilities: [
      'Enforces dataset_manifest.json status == "Active" allowlist (386 active enterprise docs; excludes 9 superseded policies & 6 eval files).',
      'Runs background auto-indexing after uploads/edits and polls filesystem changes every 60 seconds.',
      'Holds safety gates: >50 changed files or >10 missing files pause automatic changes for manual review.',
      'Withholds edited or missing files from search immediately so stale passages are never cited.',
    ],
    connectsTo: ['indexer'],
  },
  {
    id: 'indexer',
    layer: 'indexing',
    title: 'Indexing & Synchronization Engine',
    short: 'cl100k_base · SHA-256 · Vector reuse',
    files: ['backend/indexing/chunker.py', 'backend/indexing/pipeline.py', 'backend/indexing/sync.py', 'backend/indexing/freshness.py'],
    summary: 'Deterministic 500/100 token chunking, SHA-256 content+settings fingerprinting, and unlocked embedding staging.',
    responsibilities: [
      'Splits UTF-8 text into 500-token windows with 100-token overlap (step 400) via tiktoken cl100k_base.',
      'Computes SHA-256 index fingerprints covering content, chunk size, overlap, and tokenizer.',
      'Splits background indexing into find_missing (locked) -> embed_missing (unlocked) -> atomic synchronize (locked).',
      'Carries forward unchanged chunk embeddings verbatim, cutting repeat enterprise sync from 1,586 s to 1.53 s.',
    ],
    connectsTo: ['embeddings', 'vector-store'],
  },
  {
    id: 'embeddings',
    layer: 'storage',
    title: 'Embedding Providers & Sparse Head',
    short: 'BGE-M3 (1024d + Sparse) · Gemini (768d)',
    files: ['backend/indexing/providers/bge.py', 'backend/indexing/providers/gemini.py', 'backend/retrieval/sparse.py'],
    summary: 'Unified EmbeddingProvider abstraction for local BGE-M3 dense+sparse and authorized cloud Gemini embeddings.',
    responsibilities: [
      'Runs BGE-M3 dense (1024d L2-normalized) and learned sparse token weights in a single shared transformer pass.',
      'Formats Gemini Embedding 2 (768d) asymmetrically ("title: ... | text: ..." vs "task: search result | query: ...").',
      'Caches up to 256 Gemini query vectors in memory per process and batches 20 chunks per API call.',
      'Protects shared local BGE tokenizer access with a dedicated model lock.',
    ],
    connectsTo: ['vector-store', 'retrieval'],
  },
  {
    id: 'vector-store',
    layer: 'storage',
    title: 'ChromaDB & Published Snapshot Store',
    short: 'Model-isolated HNSW · index.json · SQLite ledger',
    files: ['backend/indexing/vector_store.py', 'backend/gemini/quota.py'],
    summary: 'Persistent local storage combining model-isolated ChromaDB cosine HNSW collections, atomic JSON snapshots, and a shared quota ledger.',
    responsibilities: [
      'Isolates incompatible vector spaces via collection names encoding (model, dimensions, input_format) with embedding_function=None.',
      'Publishes chunk text, fingerprints, and sparse token weights atomically via index.tmp -> index.json under FileLock.',
      'Serializes SQLite status reads and native Chroma writes via a process-local _database_io leaf lock to prevent deadlocks.',
      'Shares cross-process Gemini rate/daily limits in ~/.guidely/gemini_usage.sqlite3.',
    ],
    connectsTo: ['retrieval'],
  },
  {
    id: 'retrieval',
    layer: 'retrieval',
    title: 'Hybrid Retrieval & Fusion Engine',
    short: 'BM25 · Dense · Sparse · RRF (k=60) · TinyBERT',
    files: ['backend/retrieval/hybrid.py', 'backend/retrieval/bm25.py', 'backend/retrieval/dense.py', 'backend/retrieval/fusion.py', 'backend/retrieval/reranker.py'],
    summary: 'Combines complementary lexical, dense semantic, and learned sparse signals with rank fusion and failure isolation.',
    responsibilities: [
      'Runs Pure-Python Okapi BM25 (k1=1.2, b=0.75), Chroma HNSW dense search (1 - distance), and exact dot-product sparse search.',
      'Merges heterogeneous score scales via Weighted Reciprocal Rank Fusion (default k=60, unit weights, 10 candidates/method).',
      'Supports optional TinyBERT cross-encoder reranking and per-scorer relevance thresholds in Lab/API.',
      'Isolates method failures: partial results still return HTTP 200 with explicit degraded/partial_methods notices.',
    ],
    connectsTo: ['rag'],
  },
  {
    id: 'rag',
    layer: 'generation',
    title: 'Context, LLMs & Grounding Validator',
    short: 'Qwen3 4B · Gemini 3.5 Flash-Lite · Quote verification',
    files: ['backend/rag/context.py', 'backend/rag/prompt.py', 'backend/rag/models.py', 'backend/rag/grounding.py', 'backend/rag/pipeline.py', 'backend/gemini/calls.py'],
    summary: 'Assembles bounded evidence prompts, invokes local Ollama or cloud Gemini without silent fallback, and strictly validates every citation.',
    responsibilities: [
      'Merges adjacent chunks, strips duplicate overlap seams, and fits provider token budgets (3,072 local / 16,000 cloud).',
      'Enforces an explicit server-side allowlist (qwen3:4b-instruct via Ollama, gemini-3.5-flash-lite via Google API) with zero silent provider switching.',
      'Validates every claim against verbatim quotes inside a single source chunk, running calculation & support checks plus at most one repair pass.',
      'Caps cloud usage at 3 Gemini calls per question total (embedding + generation + retry/repair).',
    ],
    connectsTo: ['api'],
  },
  {
    id: 'eval',
    layer: 'eval',
    title: 'Evaluation & Benchmark Suite',
    short: 'Held-out splits · Latency · Cache & Audit checks',
    files: ['backend/evaluation/benchmark.py', 'backend/evaluation/rag.py', 'backend/evaluation/metrics.py', 'backend/evaluation/live.py'],
    summary: 'Reproducible CLI harnesses measuring Retrieval@K, MRR, Recall, abstention rates, end-to-end timings, and review worksheets.',
    responsibilities: [
      'Splits 185 active enterprise prompts into 37 tuning (id % 5 == 0) and 148 held-out cases (132 answerable, 16 unanswerable).',
      'Requires exact source path + gold excerpt presence in top-K chunks (not just filename matching).',
      'Enforces opt-in --allow-gemini safeguards, resumable runs, and RAM/CPU stop floors (resources.py) for local LLM tests.',
      'Generates structured JSON worksheets for human reference-coverage and highlight-precision grading.',
    ],
    connectsTo: ['retrieval', 'api'],
  },
];

/* ───────────── Interactive RAG Pipeline Visualization ───────────── */

export interface PipelineStage {
  id: string;
  phase: 'indexing' | 'retrieval';
  step: number;
  title: string;
  module: string;
  summary: string;
  detail: string;
  exampleIn: string;
  exampleOut: string;
}

export const PIPELINE_STAGES: readonly PipelineStage[] = [
  // Indexing workflow (7 stages)
  {
    id: 'idx-load',
    phase: 'indexing',
    step: 1,
    title: 'Document Ingestion & Allowlist',
    module: 'backend/indexing/loader.py',
    summary: 'Resolves Active manifest records or scans UTF-8 .md/.txt files while rejecting blank inputs and path traversal.',
    detail: 'For the Dr. Hussain AI enterprise dataset, dataset_manifest.json selects 386 Active Markdown files and excludes 9 superseded policies, evaluation keys, QA reports, and binary attachments.',
    exampleIn: 'backend/data/dr-hussain-ai-dataset/dataset_manifest.json',
    exampleOut: '386 Active UTF-8 documents (0 evaluation leakage)',
  },
  {
    id: 'idx-chunk',
    phase: 'indexing',
    step: 2,
    title: 'Overlapping Token Chunking',
    module: 'backend/indexing/chunker.py',
    summary: 'Encodes text with tiktoken cl100k_base into 500-token windows advancing by 400 tokens (100-token overlap).',
    detail: 'Overlap prevents rules or policy deadlines sitting near chunk boundaries from being cut away from their governing subject. 386 enterprise documents yield 415 deterministic chunks.',
    exampleIn: 'trust-governance-and-data-protection-standard.md (342 tokens)',
    exampleOut: 'Chunk 0: tokens 1..342 (for 1,050-token docs: 1..500, 401..900, 801..1050)',
  },
  {
    id: 'idx-fingerprint',
    phase: 'indexing',
    step: 3,
    title: 'SHA-256 Fingerprinting',
    module: 'backend/indexing/pipeline.py',
    summary: 'Hashes UTF-8 content together with chunk size, overlap, and tokenizer into a canonical version fingerprint.',
    detail: 'Chunk IDs take the form <document_id>:<fp12>:<chunk_index>. Because the fingerprint excludes the embedding model, BM25, BGE dense, BGE sparse, and Gemini all share identical chunk IDs.',
    exampleIn: '{ content_hash, chunk_size: 500, chunk_overlap: 100, tokenizer: "cl100k_base" }',
    exampleOut: 'chunk_id: "trust-governance-...md:a1b2c3d4e5f6:0"',
  },
  {
    id: 'idx-cache',
    phase: 'indexing',
    step: 4,
    title: 'Reuse Check & Unlocked Staging',
    module: 'backend/indexing/sync.py',
    summary: 'Checks stored vectors under a brief lock, carries forward identical chunks, and batches only missing passages outside the lock.',
    detail: 'If a document is saved without changes—or only one section changes—unchanged chunks reuse 100% of stored embeddings with zero model inference or cloud API calls.',
    exampleIn: 'Repeat enterprise sync (386 docs / 415 chunks)',
    exampleOut: '386/386 unchanged · 0 new BGE dense/sparse vectors · 1.53 s',
  },
  {
    id: 'idx-embed',
    phase: 'indexing',
    step: 5,
    title: 'Embedding Generation (Local / Cloud)',
    module: 'backend/indexing/providers/',
    summary: 'Encodes missing chunks via local BGE-M3 (shared single-pass 1024d dense + learned sparse) or authorized Gemini Embedding 2 (768d).',
    detail: 'BGE-M3 computes both L2-normalized dense embeddings and ReLU-projected token weights in one forward pass (max drift <= 0.000005). Cloud Gemini indexing requires explicit user consent.',
    exampleIn: 'Missing chunk text (+ title wrapper for Gemini)',
    exampleOut: 'BGE: 1024d float vector + sparse {token_id: weight} · Gemini: 768d vector',
  },
  {
    id: 'idx-store',
    phase: 'indexing',
    step: 6,
    title: 'Model-Isolated Vector Upsert',
    module: 'backend/indexing/vector_store.py',
    summary: 'Validates dimensions and finite norms, then writes batches into model-specific ChromaDB cosine HNSW collections.',
    detail: 'Collections encode (model, dimensions, input_format)—e.g. guidely_baai-bge-m3_1024d_plain-v1 vs guidely_gemini-embedding-2_768d_title-text-v1—so incompatible spaces can never mix.',
    exampleIn: 'Batch upsert (<= 1,000 records under _database_io guard)',
    exampleOut: 'ChromaDB collection updated; stale SQLite status cache invalidated',
  },
  {
    id: 'idx-publish',
    phase: 'indexing',
    step: 7,
    title: 'Atomic Snapshot & Safe Cleanup',
    module: 'backend/indexing/sync.py',
    summary: 'Swaps index.tmp -> index.json atomically before deleting obsolete chunk IDs, ensuring failed runs leave prior data live.',
    detail: 'Write-new-before-delete guarantees search never sees half-updated documents. If a file changes mid-job, DocumentChanged aborts publication without corrupting the active snapshot.',
    exampleIn: 'Staged snapshot + new chunk IDs',
    exampleOut: 'Atomic index.json published · obsolete IDs pruned cleanly',
  },

  // Retrieval & Generation workflow (6 stages)
  {
    id: 'ret-query',
    phase: 'retrieval',
    step: 1,
    title: 'Query Validation & Effort Resolution',
    module: 'backend/api/schemas.py',
    summary: 'Validates 1..1,000 char questions, resolves Ask effort preset (Low / Medium / High / X-High), and masks modified files.',
    detail: 'Effort is independent of the generation model: Low = BM25, Medium = BM25 + BGE Dense, High = + BGE Sparse, X-High = + Gemini Dense. Stale files are withheld from search.',
    exampleIn: '"How often is access recertified?" · effort: "medium"',
    exampleOut: 'Active methods: [bm25, bge] · 0 withheld documents',
  },
  {
    id: 'ret-encode',
    phase: 'retrieval',
    step: 2,
    title: 'Parallel Signal Encoding & Caching',
    module: 'backend/retrieval/index.py',
    summary: 'Tokenizes query for BM25, runs local BGE-M3 (sharing dense+sparse pass on High/X-High), and checks the 256-entry Gemini query cache.',
    detail: 'BM25 regex preserves enterprise identifiers like POL-004, EMP-0001, and v1.2 while removing 31 stopwords. Repeated Gemini queries hit the in-memory cache with 0 API calls.',
    exampleIn: 'Query string + covered chunk ID allowlist',
    exampleOut: 'BM25 tokens: ["often", "access", "recertified"] + 1024d BGE query vector',
  },
  {
    id: 'ret-search',
    phase: 'retrieval',
    step: 3,
    title: 'Multi-Signal Similarity Search',
    module: 'backend/retrieval/{bm25,dense,sparse}.py',
    summary: 'Retrieves top-10 candidates per method restricted strictly to published covered chunk IDs, isolating per-method failures.',
    detail: 'BM25 ranks employee-handbook.md #1 (4.86) and trust-governance-standard.md #2 (4.27). BGE-M3 Dense ranks trust-governance-standard.md #1 (0.91 cosine) and employee-handbook.md #2 (0.79).',
    exampleIn: 'BM25 postings + Chroma HNSW (1 - distance) + Sparse dot products',
    exampleOut: 'Ranked candidate lists + per-method diagnostics & partial_methods flags',
  },
  {
    id: 'ret-fuse',
    phase: 'retrieval',
    step: 4,
    title: 'Weighted RRF Fusion & Top-K Selection',
    module: 'backend/retrieval/fusion.py',
    summary: 'Merges incompatible raw score scales via RRF(d) = sum(w_m / (k + rank_m(d))) with k = 60, selecting top-3 passages.',
    detail: 'Optional TinyBERT cross-encoder reranking and per-scorer relevance cutoffs are exposed in Lab/API, but kept off by default in Ask because benchmarks showed TinyBERT reduced enterprise Retrieval@3 from 91.7% to 87.1%.',
    exampleIn: 'Trust Standard: BM25 #2 + BGE #1 -> 1/62 + 1/61 = 0.032522',
    exampleOut: 'Top-3 fused passages passed to context builder',
  },
  {
    id: 'ret-context',
    phase: 'retrieval',
    step: 5,
    title: 'Context Assembly & Grounded Generation',
    module: 'backend/rag/{context,prompt,provider}.py',
    summary: 'Merges neighboring chunks, trims overlap seams within token budgets (3,072 local / 16,000 cloud), and requests structured JSON claims.',
    detail: 'Untrusted document text is serialized as numbered evidence records separate from static system rules. Generation runs on either local Ollama (qwen3:4b-instruct) or cloud Gemini (gemini-3.5-flash-lite) with zero silent fallback.',
    exampleIn: 'Bounded evidence JSON + Pydantic Draft schema',
    exampleOut: 'Structured Draft { status: "answered", claims: [...], citations: [...] }',
  },
  {
    id: 'ret-validate',
    phase: 'retrieval',
    step: 6,
    title: 'Provenance Validation, Repair & Attribution',
    module: 'backend/rag/{grounding,support,calculation}.py',
    summary: 'Verifies every citation ID, verbatim substring quote in a single chunk, lexical/numeric support, and triggers at most one repair pass.',
    detail: 'If validation fails after repair, Guidely returns HTTP 502 (unsupported_claim / invalid_citation) rather than showing an unverified guess. The React frontend re-verifies every claim and quote before rendering.',
    exampleIn: 'Claim: "Access is recertified every 90 days." + Quote check',
    exampleOut: 'Verified citation [1] -> "Access recertification runs every 90 days."',
  },
];

export const EFFORT_PRESETS = [
  { id: 'low', label: 'Low', subtitle: 'Quick search', methods: ['BM25'], cloud: false, note: 'Sub-millisecond lexical match; zero neural RAM.' },
  { id: 'medium', label: 'Medium (Default)', subtitle: 'Balanced search', methods: ['BM25', 'BGE-M3 Dense'], cloud: false, note: 'Best local quality/latency balance (89.4% held-out Retrieval@3).' },
  { id: 'high', label: 'High', subtitle: 'Deeper search', methods: ['BM25', 'BGE-M3 Dense', 'BGE-M3 Sparse'], cloud: false, note: 'Highest measured held-out Retrieval@3 (91.7%); shares BGE pass.' },
  { id: 'x-high', label: 'X-High', subtitle: 'Extended search', methods: ['BM25', 'BGE-M3 Dense', 'BGE-M3 Sparse', 'Gemini Dense'], cloud: true, note: 'Adds 768d cloud embeddings; sends query text to Google.' },
] as const;

/* ───────────── Engineering & Algorithms ───────────── */

export interface AlgorithmCard {
  id: string;
  title: string;
  tag: string;
  problem: string;
  mechanism: string;
  whyItMatters: string;
  formula?: string;
  codeLang?: string;
  codeFile?: string;
  code?: string;
}

export const ALGORITHMS: readonly AlgorithmCard[] = [
  {
    id: 'sha256',
    title: 'SHA-256 Document & Settings Fingerprinting',
    tag: 'backend/indexing/pipeline.py',
    problem: 'Re-embedding unchanged documents wastes cloud API quota and minutes of local CPU inference, while changing chunk parameters without invalidation silently mixes incompatible segments.',
    mechanism: 'Computes a 64-hex SHA-256 content hash of UTF-8 text, then hashes a sorted JSON dictionary of content_hash, chunk_size, chunk_overlap, and tokenizer into index_fingerprint. Every chunk receives a versioned chunk_id (<doc_id>:<fp12>:<chunk_index>).',
    whyItMatters: 'Excluding the embedding model from chunk IDs allows BM25, BGE dense, BGE sparse, and Gemini to join hits directly during RRF fusion—while repeat enterprise syncs reuse 386/386 documents in 1.53 s with zero new vectors.',
    codeLang: 'python',
    codeFile: 'backend/indexing/pipeline.py',
    code: `def get_index_fingerprint(content_hash: str, chunk_size: int, overlap: int) -> str:
    settings = {
        "content_hash": content_hash,
        "chunk_size": chunk_size,
        "chunk_overlap": overlap,
        "tokenizer": tokenizer.name,  # "cl100k_base"
    }
    return hash_text(json.dumps(settings, sort_keys=True))`,
  },
  {
    id: 'chunking',
    title: 'Deterministic Overlapping Token Windows',
    tag: 'backend/indexing/chunker.py',
    problem: 'Fixed character splits break multi-byte tokens mid-word and sever policy conditions from their governing section when a rule falls on a chunk boundary.',
    mechanism: 'Encodes text via tiktoken cl100k_base (encode_ordinary) into 500-token windows advancing by step = 400 (100-token overlap). For a 1,050-token file, windows cover tokens 1..500, 401..900, and 801..1,050.',
    whyItMatters: 'Aligns cleanly with embedding and LLM context budgets while preserving boundary context. Context assembly later deduplicates exact overlap seams before prompt construction.',
    formula: 'step = CHUNK_SIZE - CHUNK_OVERLAP = 500 - 100 = 400 tokens',
    codeLang: 'python',
    codeFile: 'backend/indexing/chunker.py',
    code: `step = chunk_size - overlap  # 400 tokens
for index, start in enumerate(range(0, len(tokens), step)):
    chunk_tokens = tokens[start : start + chunk_size]
    chunks.append({"chunk_index": index, "token_count": len(chunk_tokens),
                   "text": tokenizer.decode(chunk_tokens)})
    if start + chunk_size >= len(tokens):
        break`,
  },
  {
    id: 'isolation',
    title: 'Model-Specific Vector Space Isolation',
    tag: 'backend/indexing/vector_store.py',
    problem: 'Vectors from different embedding models—or even the same model with a different prompt template—occupy incompatible coordinate spaces. Mixing them corrupts HNSW nearest-neighbor graphs.',
    mechanism: 'EmbeddingSpec encodes (model_slug, dimensions, input_format) into a dedicated ChromaDB collection name, verifies metadata on every open, disables Chroma built-in embeddings (embedding_function=None), and validates finite unit norms pre-write.',
    whyItMatters: 'Guarantees BGE-M3 (1024d plain-v1) and Gemini Embedding 2 (768d title-text-v1) can never collide, while still allowing multi-dense retrieval to combine their ranked lists via RRF.',
    formula: 'sim_cosine(q, d) = 1 - distance_HNSW = (q · d) / (||q||₂ ||d||₂)',
    codeLang: 'python',
    codeFile: 'backend/indexing/vector_store.py',
    code: `@dataclass(frozen=True)
class EmbeddingSpec:
    model: str; dimensions: int; input_format: str

    @property
    def collection_name(self) -> str:
        slug = re.sub(r"[^a-z0-9.-]+", "-", self.model.lower()).strip("-.")
        return f"guidely_{slug}_{self.dimensions}d_{self.input_format}"`,
  },
  {
    id: 'rrf',
    title: 'Weighted Reciprocal Rank Fusion & Top-K Retrieval',
    tag: 'backend/retrieval/fusion.py',
    problem: 'Okapi BM25 scores are unbounded (e.g. 4.86), cosine similarities live in [-1, 1] (e.g. 0.91), and sparse dot products vary by passage length. Raw scores cannot be added directly.',
    mechanism: 'Each active retriever fetches 10 candidates (scoped to published chunk IDs). Weighted RRF fuses one-based ranks using k = 60, awarding each method at most one vote per chunk, then emits the top-3 final passages.',
    whyItMatters: 'A passage ranked #2 by BM25 and #1 by BGE Dense scores 1/62 + 1/61 = 0.03252, beating a single-method #1 hit (1/61 = 0.01639)—lifting enterprise Retrieval@3 from 81.1% (BM25) to 91.7% (3-way hybrid).',
    formula: 'RRF(d) = Σ_{m : d ∈ L_m}  w_m / (k + rank_m(d)),   default k = 60, w_m = 1.0',
    codeLang: 'python',
    codeFile: 'backend/retrieval/fusion.py',
    code: `for rank, hit in enumerate(lists[name], 1):
    result = merged[hit.chunk_id]
    if name not in result.ranks:
        result.ranks[name] = rank
        result.scores[name] = hit.score
        result.score += weight / (k + rank)  # k = 60`,
  },
  {
    id: 'shared-bge',
    title: 'Shared Single-Pass BGE-M3 & Embedding Caching',
    tag: 'backend/retrieval/sparse.py & backend/indexing/sync.py',
    problem: 'Running separate transformer passes for BGE-M3 dense vectors and BGE-M3 learned sparse weights doubles CPU inference cost, and repeated cloud queries drain API quota.',
    mechanism: 'One forward pass extracts both L2-normalized first-token dense embeddings and ReLU-projected token weights (max positive weight per token ID via sparse_linear.pt). Separately, Gemini query embeddings use a 256-entry in-process LRU cache.',
    whyItMatters: 'Measured drift between single-pass and dual-pass BGE vectors is at most 0.000005 across real chunks—halving local indexing and High/X-High query compute while keeping stored sparse indexes valid.',
    formula: 'sim_sparse(q, d) = Σ_{t ∈ q ∩ d} w_q(t) · w_d(t)',
  },
  {
    id: 'safe-reindex',
    title: 'Write-New-Before-Delete & Atomic Snapshot Publication',
    tag: 'backend/indexing/pipeline.py & backend/documents/indexer.py',
    problem: 'Deleting old chunks before generating new embeddings destroys live search data if an API call fails mid-run; holding the dataset lock during slow local inference blocks all concurrent user searches.',
    mechanism: 'Background indexing splits into three phases: find_missing (locked, fast) -> embed_missing (unlocked, slow) -> synchronize (locked, atomic index.tmp -> index.json swap). Failed upserts roll back only newly written IDs.',
    whyItMatters: 'Search remains responsive during slow local embedding runs, changed files are withheld until publication so stale text is never quoted, and interrupted jobs resume automatically on server restart.',
    codeLang: 'python',
    codeFile: 'backend/indexing/pipeline.py',
    code: `try:
    vector_store.store_chunks(collection, new_chunks)
except Exception:
    vector_store.delete_chunks(collection, sorted(new_ids - old_ids))
    raise
obsolete_ids = sorted(old_ids - new_ids)
vector_store.delete_chunks(collection, obsolete_ids)`,
  },
];

/* ───────────── AI Models Catalog ───────────── */

export type ModelCategory = 'embedding' | 'local-llm' | 'cloud-llm' | 'reranker';

export interface AiModelEntry {
  id: string;
  name: string;
  provider: string;
  category: ModelCategory;
  categoryLabel: string;
  parameters: string;
  dimensions: string;
  environment: 'Local CPU' | 'Local (Ollama)' | 'Cloud (Google API)';
  purpose: string;
  collectionOrId: string;
  evidenceStatus: 'measured' | 'partial' | 'supported';
  evidenceBadge: string;
  evaluationSummary: string;
  notes: string;
}

export const AI_MODELS: readonly AiModelEntry[] = [
  {
    id: 'bge-m3-dense',
    name: 'BAAI/bge-m3 (Dense)',
    provider: 'BAAI · Sentence Transformers',
    category: 'embedding',
    categoryLabel: 'Embedding Model',
    parameters: 'Unspecified in repo',
    dimensions: '1,024 (L2-normalized)',
    environment: 'Local CPU',
    purpose: 'Semantic dense retrieval via ChromaDB cosine HNSW (Medium, High, X-High presets)',
    collectionOrId: 'guidely_baai-bge-m3_1024d_plain-v1',
    evidenceStatus: 'measured',
    evidenceBadge: 'Benchmarked (Sample & Enterprise)',
    evaluationSummary: '80.3% standalone Retrieval@3 (106/132) · 89.4% paired with BM25 (333 ms median CPU)',
    notes: 'Pinned Hugging Face revision 5617a9f6. Shares one loaded SentenceTransformer (~2.05 GB peak RAM) with the sparse head.',
  },
  {
    id: 'bge-m3-sparse',
    name: 'BAAI/bge-m3 + sparse_linear.pt',
    provider: 'BAAI · Hugging Face Hub',
    category: 'embedding',
    categoryLabel: 'Embedding Model (Learned Sparse)',
    parameters: '3.5 KB sparse projection head',
    dimensions: 'Variable token-ID weight map',
    environment: 'Local CPU',
    purpose: 'Context-aware lexical retrieval via exact inverted dot-product postings (High, X-High presets)',
    collectionOrId: 'Stored in index.json (vectors)',
    evidenceStatus: 'measured',
    evidenceBadge: 'Benchmarked (Sample & Enterprise)',
    evaluationSummary: '87.9% standalone Retrieval@3 (116/132, 0.8557 MRR@5) · 91.7% in 3-way hybrid',
    notes: 'Strongest single retriever on the held-out enterprise set; shares the transformer forward pass with BGE dense.',
  },
  {
    id: 'gemini-embedding-2',
    name: 'gemini-embedding-2',
    provider: 'Google Gemini API',
    category: 'embedding',
    categoryLabel: 'Embedding Model (Cloud)',
    parameters: 'Proprietary (unspecified)',
    dimensions: '768 (configured)',
    environment: 'Cloud (Google API)',
    purpose: 'Optional cloud dense retrieval (X-High preset & Lab); asymmetric title+text / query templates',
    collectionOrId: 'guidely_gemini-embedding-2_768d_title-text-v1',
    evidenceStatus: 'partial',
    evidenceBadge: 'Indexed & Verified Live (Quality Unmeasured)',
    evaluationSummary: 'All 386 enterprise docs (415 chunks, 153,466 tokens) indexed in 22 requests (5m 22s); held-out Retrieval@3 not benchmarked',
    notes: 'Requires explicit cloud_confirmed consent for automatic indexing; 256-entry query cache prevents repeat query charges.',
  },
  {
    id: 'qwen3-4b',
    name: 'qwen3:4b-instruct',
    provider: 'Qwen via Ollama',
    category: 'local-llm',
    categoryLabel: 'Local Language Model',
    parameters: '4B class',
    dimensions: '8,192 ctx / 1,024 out (default)',
    environment: 'Local (Ollama)',
    purpose: 'Default private local answer generation (API option ID: qwen3-4b-instruct)',
    collectionOrId: 'qwen3-4b-instruct (Ollama: qwen3:4b-instruct)',
    evidenceStatus: 'partial',
    evidenceBadge: 'Partial Dev Run (8 / 41 Cases)',
    evaluationSummary: '5/8 valid cited answers, 2/8 validator-rejected, 1/8 abstained · ~124 s median on Ryzen 7 5700U CPU (~4.2 tok/s)',
    notes: 'Protected by 3.5 GB free-RAM pre-load guard, 2 min idle unload, and 3 bytes/token local evidence budget (3,072 tokens).',
  },
  {
    id: 'gemini-3-5-flash-lite',
    name: 'gemini-3.5-flash-lite',
    provider: 'Google Gemini API',
    category: 'cloud-llm',
    categoryLabel: 'Cloud Language Model',
    parameters: 'Proprietary (unspecified)',
    dimensions: '1,048,576 in / 65,536 out',
    environment: 'Cloud (Google API)',
    purpose: 'Optional cloud structured JSON answer generation (opt-in; never silent fallback)',
    collectionOrId: 'gemini-3.5-flash-lite',
    evidenceStatus: 'measured',
    evidenceBadge: 'Measured Live (Sample & Enterprise)',
    evaluationSummary: 'Sample: 14/15 answered, 5/5 abstained, 3.85 s median · Enterprise: 8/20 answered, 4/4 abstained, 5.27 s median',
    notes: 'Governed by shared SQLite quota ledger (local budgeting assumptions: 15 RPM / 500 RPD) and max 3 calls/question.',
  },
  {
    id: 'tinybert-reranker',
    name: 'ms-marco-TinyBERT-L2-v2',
    provider: 'cross-encoder · Sentence Transformers',
    category: 'reranker',
    categoryLabel: 'Cross-Encoder Reranker',
    parameters: '17.6 MB weights',
    dimensions: '1 relevance logit per (query, passage)',
    environment: 'Local CPU',
    purpose: 'Optional shortlist rescoring in Retrieval Lab / API (disabled by default in Ask presets)',
    collectionOrId: 'cross-encoder/ms-marco-TinyBERT-L2-v2',
    evidenceStatus: 'measured',
    evidenceBadge: 'Benchmarked (Disabled by Default)',
    evaluationSummary: 'Lifted BM25-only from 81.1% -> 85.6%, but reduced 3-way hybrid from 91.7% -> 87.1% while doubling p95 latency',
    notes: 'Empirical evaluation justified keeping reranking off in default Ask presets while exposing it interactively in Lab.',
  },
];

/* ───────────── Research & Evaluation Benchmarks ───────────── */

export interface RetrievalBenchmarkRow {
  config: string;
  label: string;
  at1: number;
  at3: number;
  at3Pct: number;
  at5: number;
  mrr5: number;
  recall5: number;
  medianMs: number;
  p95Ms: number;
  highlight?: boolean;
  note: string;
}

export const ENTERPRISE_RETRIEVAL_BENCHMARKS: readonly RetrievalBenchmarkRow[] = [
  {
    config: 'bm25',
    label: 'BM25 (Lexical)',
    at1: 78,
    at3: 107,
    at3Pct: 81.1,
    at5: 116,
    mrr5: 0.6994,
    recall5: 0.7765,
    medianMs: 0.42,
    p95Ms: 1.08,
    note: 'Fastest baseline (Low preset); clears 80% target with zero neural RAM.',
  },
  {
    config: 'bge',
    label: 'BGE-M3 Dense',
    at1: 92,
    at3: 106,
    at3Pct: 80.3,
    at5: 116,
    mrr5: 0.7625,
    recall5: 0.7639,
    medianMs: 342.77,
    p95Ms: 479.39,
    note: 'Stronger @1 than BM25 (69.7% vs 59.1%) for paraphrased questions.',
  },
  {
    config: 'sparse',
    label: 'BGE-M3 Sparse',
    at1: 109,
    at3: 116,
    at3Pct: 87.9,
    at5: 120,
    mrr5: 0.8557,
    recall5: 0.8093,
    medianMs: 328.09,
    p95Ms: 559.09,
    note: 'Highest single-method @1 (82.6%) and MRR@5 (0.8557) on enterprise corpus.',
  },
  {
    config: 'bge+bm25',
    label: 'BGE Dense + BM25',
    at1: 89,
    at3: 118,
    at3Pct: 89.4,
    at5: 125,
    mrr5: 0.7823,
    recall5: 0.8573,
    medianMs: 332.79,
    p95Ms: 532.96,
    highlight: true,
    note: 'Default Medium preset: +8.3 pp over BM25 with highest Recall@5 (0.8573).',
  },
  {
    config: 'bge+sparse',
    label: 'BGE Dense + Sparse',
    at1: 104,
    at3: 118,
    at3Pct: 89.4,
    at5: 126,
    mrr5: 0.8466,
    recall5: 0.851,
    medianMs: 648.37,
    p95Ms: 868.34,
    note: 'Ties bge+bm25 at @3 with higher @1 (78.8%) and @5 (95.5%).',
  },
  {
    config: 'bge+sparse+bm25',
    label: 'BGE Dense + Sparse + BM25',
    at1: 104,
    at3: 121,
    at3Pct: 91.7,
    at5: 126,
    mrr5: 0.8556,
    recall5: 0.8561,
    medianMs: 680.23,
    p95Ms: 1100.7,
    highlight: true,
    note: 'Peak held-out Retrieval@3 (121/132 = 91.7%); corresponds to High preset.',
  },
  {
    config: 'bge+sparse+bm25+rerank',
    label: '3-Way Hybrid + TinyBERT',
    at1: 93,
    at3: 115,
    at3Pct: 87.1,
    at5: 124,
    mrr5: 0.7908,
    recall5: 0.8321,
    medianMs: 812.65,
    p95Ms: 2137.08,
    note: 'Degraded hybrid Retrieval@3 (-4.6 pp) and nearly doubled p95 latency.',
  },
];

export type TargetStatus = 'met' | 'missed' | 'unverified' | 'recorded';

export interface AuditTargetRow {
  metric: string;
  target: string;
  result: string;
  status: TargetStatus;
  statusLabel: string;
}

export const AUDIT_TARGETS: readonly AuditTargetRow[] = [
  {
    metric: 'Sample Retrieval@3',
    target: '>= 80% (10-20 answerable)',
    result: '15 / 15 (100%) manual BM25 review & automated BM25/hybrid checks',
    status: 'met',
    statusLabel: 'Met',
  },
  {
    metric: 'Enterprise Retrieval@3 (Held-out)',
    target: 'Supplementary (>= 80% bar)',
    result: '81.1% BM25 · 89.4% BGE+BM25 · 91.7% 3-way hybrid (n = 132)',
    status: 'met',
    statusLabel: 'Met',
  },
  {
    metric: 'Unchanged Embedding Cache Reuse',
    target: '100% after >= 5 repeated queries',
    result: '5/5 sample & 386/386 enterprise unchanged; 0 new dense or sparse vectors',
    status: 'met',
    statusLabel: 'Met',
  },
  {
    metric: 'Required Failure Handling',
    target: '4 cases with typed HTTP codes',
    result: 'Empty query 422 · Missing config 503 · Corrupt upload 422 · No hits 404',
    status: 'met',
    statusLabel: 'Met',
  },
  {
    metric: 'Warm Final-Answer Median Latency',
    target: '< 3.00 s',
    result: '3.85 s sample (Gemini) · 5.27 s enterprise (Gemini) · ~124 s Qwen CPU',
    status: 'missed',
    statusLabel: 'Missed',
  },
  {
    metric: 'Warm Final-Answer p95 Latency',
    target: '< 5.00 s',
    result: '6.50 s sample (n = 16) · 8.48 s enterprise (n = 15)',
    status: 'missed',
    statusLabel: 'Missed',
  },
  {
    metric: 'Correct Answer Reference Coverage',
    target: '>= 90% human-reviewed answers',
    result: '14/14 sample & 11/11 enterprise passed automated quote checks; human grading open',
    status: 'unverified',
    statusLabel: 'Human review open',
  },
  {
    metric: 'Highlighted Source Precision',
    target: '>= 80% across 10 manual checks',
    result: 'Highlighting implemented and verified structurally; 10-case human rubric open',
    status: 'unverified',
    statusLabel: 'Human review open',
  },
];

export interface LiveRunSummary {
  run: string;
  config: string;
  answerable: string;
  unanswerable: string;
  citations: string;
  latency: string;
  takeaway: string;
}

export const LIVE_GENERATION_RUNS: readonly LiveRunSummary[] = [
  {
    run: 'Sample Live RAG (20q)',
    config: 'BM25 + gemini-3.5-flash-lite',
    answerable: '14 / 15 answered (1 transient 502)',
    unanswerable: '5 / 5 abstained (0 false accepts)',
    citations: '14 / 14 valid verbatim quotes',
    latency: '3.85 s median · 6.50 s p95',
    takeaway: 'Retrieval took 16 ms; external LLM round-trip accounted for 3.79 s of median latency.',
  },
  {
    run: 'Enterprise Live RAG (24q)',
    config: 'BM25 + BGE Dense (top_k=5) + gemini-3.5-flash-lite',
    answerable: '8 / 20 answered · 4 false rejects · 6 grounding 502s · 2 transient 502s',
    unanswerable: '4 / 4 abstained (0 false accepts)',
    citations: '11 / 11 valid quotes (incl. 3-doc synthesis)',
    latency: '5.27 s median · 8.48 s p95',
    takeaway: 'Strict validator rejected derived arithmetic & loose paraphrases rather than emitting ungrounded claims.',
  },
  {
    run: 'Local Qwen Dev Run (Partial)',
    config: 'Cached hybrid hits + qwen3:4b-instruct (Ollama CPU)',
    answerable: '5 / 8 valid cited · 2 / 8 validator rejected · 1 / 8 abstained (stopped at 8/41)',
    unanswerable: 'No held-out rate established',
    citations: '5 / 5 answered passed span & quote checks',
    latency: '~124 s median (~4.2 tok/s on Ryzen 7 5700U)',
    takeaway: 'Suitable for private local functional testing, not interactive CPU-only latency targets.',
  },
];

/* ───────────── Engineering Challenges & Decisions ───────────── */

export interface ChallengeItem {
  id: string;
  category: string;
  title: string;
  evidence: string;
  problem: string;
  solution: string;
  outcome: string;
}

export const CHALLENGES: readonly ChallengeItem[] = [
  {
    id: 'chroma-deadlock',
    category: 'Concurrency & Storage',
    title: 'Reproduced ChromaDB / SQLite Status-Read Deadlock',
    evidence: 'INDEX_MANAGEMENT_REPORT.md',
    problem: 'Two 60-second watchdog dumps caught a hang when background Chroma 1.5.9 native _upsert overlapped with Documents status polling reading the same SQLite database outside the dataset lock.',
    solution: 'Introduced a process-local _database_io leaf lock in vector_store.py wrapping only SQLite status reads, client lifecycle, and per-batch Chroma writes—released between batches and never held during embedding inference.',
    outcome: 'Isolated deadlock test resolved cleanly; 4-process stress test completed 480/480 concurrent executions and 429/430 backend tests passed with zero hangs.',
  },
  {
    id: 'gemini-schema-quota',
    category: 'API Integration & Quotas',
    title: 'Gemini HTTP 400 "Too Many States for Serving" & Quota Storms',
    evidence: 'GEMINI_API_FIX_REPORT.md',
    problem: 'Nested bounded JSON schema arrays (14 claims x 5 refs x calculations) triggered HTTP 400 rejections masked as 502s, while independent scripts and stacked retries had no shared request budget.',
    solution: 'Stripped list-length bounds from the wire JSON schema (keeping strict validation in Python parse()) and built backend/gemini/ as a single cross-process SQLite quota gate capping each question at 3 total cloud calls.',
    outcome: 'Live Gemini structured generation restored on the first test; normal answers cost 1 call, worst-case retry+repair is strictly bounded to 3 calls, and Pacific-time daily cutoffs halt all processes cleanly.',
  },
  {
    id: 'duplicate-embeddings',
    category: 'Performance & Caching',
    title: 'Eliminating Duplicate Embedding Compute Across 386 Enterprise Docs',
    evidence: 'PHASE_08_11 & PHASE_05_BENCHMARK_RESULTS.md',
    problem: 'Initial offline BGE-M3 indexing of 386 enterprise documents (415 chunks) took 1,586 seconds (26m 26s) on CPU; re-embedding unchanged files on every update was untenable for both local CPU and cloud APIs.',
    solution: 'Combined SHA-256 content+settings fingerprinting, mtime+size freshness caching, one-way legacy vector seeding, and single-pass BGE dense+sparse inference.',
    outcome: 'Repeat enterprise sync verified 386/386 unchanged with 0 new vectors in 1.53 seconds (1,034x faster), and single-document edits only re-embed changed chunks.',
  },
  {
    id: 'vector-isolation',
    category: 'Model Compatibility',
    title: 'Isolating Incompatible Vector Spaces & Missing Cloud Collections',
    evidence: 'GEMINI_DENSE_FIX_REPORT.md',
    problem: 'BGE-M3 (1024d plain text) and Gemini Embedding 2 (768d asymmetric title+text) cannot share a collection; when enterprise Gemini vectors did not yet exist, searches threw a misleading generic 503 ("Index the documents first").',
    solution: 'Enforced EmbeddingSpec collection naming + metadata checks, added explicit method_not_indexed (503) diagnostics, increased Gemini batching from 4 to 20 chunks/request, and supported partial_methods notices.',
    outcome: 'All 415 enterprise chunks indexed cleanly in 22 Gemini API requests (5m 22s, 153,466 tokens) with 0 BGE vectors regenerated, and healthy methods stay searchable even when one method is incomplete.',
  },
  {
    id: 'qwen-token-budget',
    category: 'Local vs Cloud Inference',
    title: 'Local Qwen Context Starvation & Hardware Guards',
    evidence: 'PHASE_08_12_MULTI_LLM_AND_LOCAL_GENERATION.md',
    problem: 'A byte-as-token budget (safe for Gemini) starved local Qwen3 4B (which averages ~4.2 bytes/token): the system prompt filled its 8k window, leaving ~720 bytes of evidence and causing 23/28 answerable prompts to abstain.',
    solution: 'Switched local evidence budgeting to a conservative 3 bytes/token estimate (3,072 evidence tokens), added a 3.5 GB free-RAM check before Ollama model load, dynamic num_ctx sizing, and 2-minute idle unload.',
    outcome: 'Restored 4-5 full evidence passages per local prompt while preventing OOM freezes on 15.3 GiB RAM CPU hardware—and documented the real ~124 s CPU latency honestly against 3.85-5.27 s cloud Gemini.',
  },
  {
    id: 'grounding-fixes',
    category: 'Grounding & Verification',
    title: 'Multi-Reference Synthesis & Strict Verbatim Quote Checks',
    evidence: 'PHASE_08_11_LIVE_GENERATION_AND_ENTERPRISE_VERIFICATION.md',
    problem: 'Live enterprise queries synthesizing two chunks (e.g. Project Saffron Context) failed grounding because the validator checked lexical support against each quote individually instead of their union; terse clipped quotes also tripped the 60% overlap floor.',
    solution: 'Updated grounding.validate() to evaluate claim support across the union of cited quotes while still requiring every quote to appear verbatim in its chunk and contribute at least one content term; refined prompt instructions without weakening validation.',
    outcome: 'Multi-document synthesis (RAG-166) passed with 3/3 verified citations while retaining strict rejection of unverified LLM arithmetic and unsupported paraphrases.',
  },
];

/* ───────────── Technology Stack ───────────── */

export interface StackCategory {
  id: string;
  title: string;
  items: { name: string; version: string; role: string }[];
}

export const TECH_STACK: readonly StackCategory[] = [
  {
    id: 'frontend',
    title: 'Frontend',
    items: [
      { name: 'React', version: '19.3', role: 'Component UI across Ask, Lab, Documents & Settings' },
      { name: 'TypeScript', version: '6.0', role: 'Strict typed API contracts & client-side answer guards' },
      { name: 'Vite', version: '8.4', role: 'Dev server, code-splitting & production bundler' },
      { name: 'React Markdown + remark-gfm', version: '10.1 / 4.0', role: 'Safe structured rendering of cited answers & tables' },
      { name: 'Lucide React', version: '1.92', role: 'Crisp monochrome interface iconography' },
      { name: 'Custom CSS Tokens', version: 'Dark & Light', role: 'Archivo Variable + JetBrains Mono design system' },
    ],
  },
  {
    id: 'backend',
    title: 'Backend',
    items: [
      { name: 'Python', version: '3.11', role: 'Core ingestion, retrieval, RAG & evaluation runtime' },
      { name: 'FastAPI', version: '>= 0.115', role: 'Async HTTP endpoints, OpenAPI schema & dependency bounds' },
      { name: 'Uvicorn', version: '>= 0.30', role: 'ASGI server bound to loopback for local deployment' },
      { name: 'Pydantic', version: 'v2', role: 'Request validation, Draft answer schemas & typed errors' },
      { name: 'HTTPX', version: '>= 0.28', role: 'Pooled async clients for Gemini & local Ollama APIs' },
      { name: 'python-multipart / dotenv', version: '>= 0.0.20', role: 'Multipart file uploads & environment secret loading' },
    ],
  },
  {
    id: 'ai-ml',
    title: 'AI & Machine Learning',
    items: [
      { name: 'BAAI/bge-m3', version: '1024d + Sparse', role: 'Local dense embeddings & learned sparse lexical weights' },
      { name: 'Sentence Transformers + PyTorch', version: '>= 6.3', role: 'Offline neural inference & cross-encoder scoring' },
      { name: 'Ollama (qwen3:4b-instruct)', version: 'Local HTTP', role: 'Default private local LLM generation' },
      { name: 'Google GenAI SDK', version: '>= 3.9', role: 'Gemini Embedding 2 (768d) & Gemini 3.5 Flash-Lite' },
      { name: 'tiktoken (cl100k_base)', version: '>= 0.14', role: 'Deterministic 500/100 token window chunking' },
      { name: 'TinyBERT Cross-Encoder', version: 'ms-marco-L2-v2', role: 'Optional shortlist reranking in Retrieval Lab' },
    ],
  },
  {
    id: 'storage',
    title: 'Databases & Storage',
    items: [
      { name: 'ChromaDB', version: '>= 1.5.9', role: 'Persistent local cosine HNSW vector collections' },
      { name: 'Atomic index.json', version: 'Snapshot', role: 'Published chunks, fingerprints & sparse token weights' },
      { name: 'SQLite Usage Ledger', version: 'Shared', role: 'Cross-process Gemini RPM/TPM/RPD quota accounting' },
      { name: 'filelock', version: '>= 3.12', role: 'Dataset-scoped cross-process locking (index.lock)' },
    ],
  },
  {
    id: 'infra',
    title: 'Development Infrastructure',
    items: [
      { name: 'Node.js & npm', version: '22.13+ (22.x)', role: 'Frontend toolchain & reproducible lockfile builds' },
      { name: 'ESLint 10 & Prettier', version: '10.17 / 3.10', role: 'Static linting, React hooks rules & formatting' },
      { name: 'Git & Python venv', version: 'Isolated', role: 'Versioned milestones, offline Hugging Face cache mode' },
      { name: 'psutil', version: '>= 5.9', role: 'Pre-load RAM guards & local evaluation resource monitor' },
    ],
  },
  {
    id: 'testing',
    title: 'Testing & Evaluation',
    items: [
      { name: 'Python unittest + TestClient', version: '429 passing', role: 'Offline socket-blocked backend & API regression tests' },
      { name: 'Vitest + Testing Library', version: '112 passing', role: 'React component, hook & document workflow tests' },
      { name: 'axe-core', version: '4.14', role: 'Automated accessibility verification in frontend tests' },
      { name: 'Custom Benchmark CLI', version: 'evaluation/', role: 'Held-out Retrieval@K, MRR, Recall, latency & audit worksheets' },
    ],
  },
];
