/**
 * Content for the Procurely page. Every figure comes from the project's own docs/evaluation.md;
 * the request path follows backend/agent.py. Deeper detail stays in the Procurely repository.
 */
import type { TechName } from './icons';

const REPO = 'https://github.com/hussainhht/Procurely';

export const PROCURELY_LINKS = {
  repo: REPO,
  setup: `${REPO}/blob/main/docs/setup.md`,
  evaluation: `${REPO}/blob/main/docs/evaluation.md`,
} as const;

export const DEMO_VIDEO_PATH = '/worlds/procurely/procurely-demo.mp4';

export const BUILD_PARTS = [
  {
    title: 'Data engineering',
    body: 'Order numbers repeat across departments, some amounts are negative, and some rows look like duplicates. I count an order as department plus order number, store money as exact decimals, and flag odd rows instead of deleting them. After loading, the totals in MongoDB are checked against the source file.',
  },
  {
    title: 'AI engineering',
    body: 'Gemini never writes a database query. It fills in a structured plan: what to measure, how to filter, how to group. Validation rejects anything outside that structure, and Python turns approved plans into MongoDB queries. LangGraph decides when to ask for clarification, retry, or skip the model.',
  },
  {
    title: 'Full-stack development',
    body: 'FastAPI keeps the conversation and runs the workflow. The React interface shows each answer as a sentence with a chart or table. An evidence drawer holds the plan, the exact rows, and the timings. Python fills in the figures, so the model cannot change a number.',
  },
] as const;

export interface ArchStep {
  id: string;
  name: string;
  tech: string;
  role: string;
  /** The one step where the language model decides something. */
  model?: boolean;
}

/** Request order. The last step returns to the first. */
export const ARCH_STEPS: readonly ArchStep[] = [
  { id: 'ui', name: 'User interface', tech: 'React', role: 'Sends the question and shows the answer.' },
  { id: 'api', name: 'Backend', tech: 'FastAPI', role: 'Loads the conversation and starts the workflow.' },
  { id: 'graph', name: 'Workflow', tech: 'LangGraph', role: 'Screens the question and works out its context.' },
  { id: 'gemini', name: 'Planning', tech: 'Gemini', role: 'Proposes a plan. Never connects to the database.', model: true },
  { id: 'validation', name: 'Plan validation', tech: 'Pydantic', role: 'Rejects unknown fields and unsafe values.' },
  { id: 'compiler', name: 'Query compiler', tech: 'Python', role: 'Builds the database query from the approved plan.' },
  { id: 'mongodb', name: 'Database', tech: 'MongoDB', role: 'Runs it through a read-only account.' },
  { id: 'results', name: 'Results and evidence', tech: 'Python', role: 'Writes the answer from the returned rows.' },
];

export const STACK: readonly { group: string; items: readonly TechName[] }[] = [
  { group: 'Frontend', items: ['React', 'TypeScript', 'Vite'] },
  { group: 'Backend', items: ['Python', 'FastAPI', 'Pydantic'] },
  { group: 'AI', items: ['Google Gemini', 'LangGraph'] },
  { group: 'Database', items: ['MongoDB'] },
];

export const RESULTS = [
  { value: '346,018', label: 'purchase records loaded and reconciled with the source file' },
  { value: '7.2× faster', label: 'on the June order count after a query rewrite, from 444 ms to 62 ms' },
  { value: '20 of 20', label: 'database benchmarks match separate calculations from the CSV' },
  { value: '158 ms', label: 'to answer “What about 2015?” without calling the model again' },
] as const;
