// Sources: Devil-Patrick research/BUG_REPORT.csv, EXPERIMENT_METRICS.csv and audit/BUG_VERIFICATION.csv.
// Use the opening 35 ledger rows, matching the audit's published reporter breakdown.
// Later close-out rows in the current ledger are outside that cohort.
import type { AgentId } from './agents';

type Bug = readonly [id: string, reportedAt: number, reporter: AgentId, author: AgentId | null];

// Model IDs resolve through the agent roster. null denotes a process report with no code author.
export const bugs: readonly Bug[] = [
  ['BUG-001', 1407, 'lead', 'lead'],
  ['BUG-002', 1441, 'lead', 'lead'],
  ['BUG-003', 2127, 'lead', 'lead'],
  ['BUG-004', 2445, 'lead', 'lead'],
  ['BUG-005', 2463, 'lead', 'lead'],
  ['BUG-006', 2445, 'lead', null],
  ['BUG-007', 1947, 'lead', 'lead'],
  ['BUG-008', 1347, 'lead', 'lead'],
  ['BUG-101', 3683, 'test', 'lead'],
  ['BUG-102', 3683, 'test', 'lead'],
  ['BUG-103', 3683, 'test', 'lead'],
  ['BUG-104', 3683, 'test', 'lead'],
  ['BUG-105', 8002, 'lead', 'lead'],
  ['BUG-106', 4936, 'audit', 'lead'],
  ['BUG-107', 4936, 'audit', 'lead'],
  ['BUG-108', 4936, 'audit', 'lead'],
  ['BUG-109', 4936, 'audit', 'lead'],
  ['BUG-110', 5111, 'review', 'lead'],
  ['BUG-111', 5111, 'review', 'lead'],
  ['BUG-112', 5111, 'review', 'lead'],
  ['BUG-113', 5111, 'review', 'lead'],
  ['BUG-114', 5111, 'review', 'lead'],
  ['BUG-115', 5111, 'review', 'lead'],
  ['BUG-116', 5111, 'review', 'lead'],
  ['BUG-117', 5111, 'review', 'lead'],
  ['BUG-118', 5111, 'review', 'audio'],
  ['BUG-119', 5111, 'review', 'audio'],
  ['BUG-120', 5111, 'review', 'lead'],
  ['BUG-121', 5111, 'review', 'lead'],
  ['BUG-122', 5111, 'review', 'lead'],
  ['BUG-123', 5111, 'review', 'lead'],
  ['BUG-124', 5111, 'review', 'lead'],
  ['BUG-125', 5111, 'review', 'lead'],
  ['BUG-126', 5111, 'review', 'audio'],
  ['BUG-127', 5111, 'review', 'lead'],
];

export const bugCategories = [
  { id: 'different', label: 'Different model' },
  { id: 'same', label: 'Author model' },
  { id: 'process', label: 'Process report' },
] as const;

export function bugCountsAt(elapsed: number) {
  const counts = { total: 0, different: 0, same: 0, process: 0 };
  for (const [, reportedAt, reporter, author] of bugs) {
    if (reportedAt > elapsed) continue;
    const category = author === null ? 'process' : reporter === author ? 'same' : 'different';
    counts[category]++;
    counts.total++;
  }
  return counts;
}

export const notableBugs = [
  { id: 'BUG-101', title: 'Collision push-out', detail: 'The test engineer found that an entity at the exact centre of a circular collider received no push direction.' },
  { id: 'BUG-106', title: 'Camera blackout', detail: 'The independent auditor found that the camera could enter a building wall and obscure the scene.' },
  { id: 'BUG-108', title: 'Controls panel overflow', detail: 'The independent auditor found that the controls panel did not fit a common desktop viewport.' },
] as const;
