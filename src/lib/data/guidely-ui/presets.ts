/**
 * Static UI data for the Guidely world: preset questions, dataset spec, colour keys and the
 * completed / in-progress lists. Every figure here is taken from `src/content/projects/guidely.mdx`
 * or the corpus metadata; nothing is invented.
 */
import type { CorpusDocType, RetrievalMode } from '@/lib/algorithms/rag';
import { MERIDIAN_CORPUS_METADATA, MERIDIAN_EVAL_QUESTIONS } from '@/lib/data/guidely/corpus';

export const SIMULATION_BANNER =
  'Simplified browser model — hashed TF-IDF / BM25 retrieval, extractive answers, no LLM. Guidely itself is in development.';

export const REFUSAL_HEADLINE = 'Not enough context in the knowledge base';

const SHORT_LABELS: Record<string, string> = {
  'eval-01': 'Vacation days and carry-over',
  'eval-02': 'Hardware MFA and JIT access',
  'eval-03': '30-60-90 onboarding plan',
  'eval-04': 'MW-1042 latency spike',
  'eval-05': 'Horizon RPO and RTO',
  'eval-06': 'Learning stipend and approval',
  'eval-07': 'Webhook signing and retries',
  'eval-08': 'Sev-1 window and alert SLAs',
  'eval-09': 'Home-office allowance, refresh',
  'eval-10': 'Contractor SSO and SAML loops',
  'eval-11': 'Series C valuation and IPO',
  'eval-12': 'Tokyo cafeteria and parking',
};

export interface PresetQuestion {
  readonly id: string;
  readonly label: string;
  readonly question: string;
  readonly category: 'single-doc' | 'multi-doc' | 'unanswerable';
}

export const PRESET_QUESTIONS: readonly PresetQuestion[] = MERIDIAN_EVAL_QUESTIONS.map((q) => ({
  id: q.id,
  label: SHORT_LABELS[q.id] ?? q.question.slice(0, 40),
  question: q.question,
  category: q.category,
}));

export const CATEGORY_LABEL: Record<PresetQuestion['category'], string> = {
  'single-doc': 'one document',
  'multi-doc': 'two documents',
  unanswerable: 'unanswerable',
};

export const MODES: readonly { readonly id: RetrievalMode; readonly label: string; readonly hint: string }[] = [
  { id: 'vector', label: 'Vector', hint: 'hashed TF-IDF cosine' },
  { id: 'bm25', label: 'BM25', hint: 'Okapi, k1 1.2, b 0.75' },
  { id: 'hybrid', label: 'Hybrid', hint: 'blend of both' },
];

/** Chunk-size slider bounds (target characters). Default matches the engine (440). */
export const CHUNK_SLIDER = { min: 160, max: 720, step: 40, initial: 440 } as const;

export const TYPE_LABEL: Record<CorpusDocType, string> = {
  policy: 'Policy',
  guide: 'Guide',
  product: 'Product',
  project: 'Project',
  ticket: 'Ticket',
  faq: 'FAQ',
};

/** Paper-friendly categorical colours (all ≥ 3:1 on #fff for graphics). */
export const TYPE_COLOR: Record<CorpusDocType, string> = {
  policy: '#2F5BEA',
  guide: '#0F8B7A',
  product: '#C2570C',
  project: '#7A44D6',
  ticket: '#C0334D',
  faq: '#5B6270',
};

const DEPARTMENT_PALETTE = [
  '#2F5BEA',
  '#0F8B7A',
  '#C2570C',
  '#7A44D6',
  '#C0334D',
  '#8A7A1C',
  '#1F7AA8',
  '#5B6270',
] as const;

export function departmentColors(departments: readonly string[]): Record<string, string> {
  const unique = [...new Set(departments)].sort();
  return Object.fromEntries(unique.map((d, i) => [d, DEPARTMENT_PALETTE[i % DEPARTMENT_PALETTE.length] ?? '#5B6270']));
}

const D = MERIDIAN_CORPUS_METADATA.guidelyReportedDataset;

export interface DatasetRow {
  readonly item: string;
  readonly count: number;
  readonly note: string;
}

/** USER-REPORTED counts for Guidely's real (non-public) dataset. */
export const DATASET_ROWS: readonly DatasetRow[] = [
  { item: 'Files', count: D.files, note: 'All files in the dataset' },
  { item: 'Knowledge-base documents', count: D.knowledgeBaseDocs, note: 'Documents the assistant answers from' },
  { item: 'Employee profiles', count: D.syntheticEmployeeProfiles, note: 'Synthetic' },
  { item: 'Departments', count: D.departments, note: 'Across the profiles' },
  { item: 'Products', count: D.products, note: 'Records' },
  { item: 'Projects', count: D.projects, note: 'Records' },
  { item: 'Customers', count: D.customers, note: 'Records' },
  { item: 'Support tickets', count: D.supportTickets, note: 'Records' },
  { item: 'Evaluation questions', count: D.evaluationQuestions, note: 'Prepared by me to test the assistant' },
];

export interface StatusItem {
  readonly text: string;
  readonly evidence?: 'user-reported' | 'verified' | 'unverified';
}

/** What the content entry reports as done. */
export const COMPLETED: readonly StatusItem[] = [
  { text: 'Evaluation dataset prepared: documents, profiles, records and 200 test questions.', evidence: 'user-reported' },
  { text: 'A public explorer of the retrieval idea, running in your browser (this page).' },
  { text: 'Stack named: Python, FastAPI, React and Vite.', evidence: 'user-reported' },
];

/** What the content entry says is still in progress or open. */
export const IN_PROGRESS: readonly StatusItem[] = [
  {
    text: 'The assistant itself: answers staff questions from internal documents and cites the sources it used.',
    evidence: 'user-reported',
  },
  { text: 'A public repository and a release. Neither exists yet.' },
  { text: 'An evaluation of the real assistant. No accuracy figure is published.' },
];

/** From the “Outcome” section: claims this page deliberately does not make. */
export const NOT_CLAIMED: readonly string[] = [
  'Accuracy, latency or usage numbers.',
  'That the assistant is deployed or that staff use it.',
  'That production retrieval resembles the explorer.',
  'Any company document. The explorer’s corpus is fictional.',
];

export interface StackItem {
  readonly name: string;
  readonly kind: string;
}

/** Reported stack, described as tools only (no claims about how Guidely uses them). */
export const REPORTED_STACK: readonly StackItem[] = [
  { name: 'Python', kind: 'Language' },
  { name: 'FastAPI', kind: 'Python web framework' },
  { name: 'React', kind: 'UI library' },
  { name: 'Vite', kind: 'Front-end build tool' },
];
