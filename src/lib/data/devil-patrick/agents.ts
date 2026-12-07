// Sources: Devil-Patrick research/AGENT_TASKS.csv, PROJECT_TIMELINE.csv and audit/AGENT_COMPARISON.csv.
// The roster groups research and modelling into one lane because Gemini 4 Neon did both.
export const agents = [
  { id: 'lead', role: 'Lead', model: 'Claude Opus 5.5', provider: 'Claude' },
  { id: 'audit', role: 'Independent audit', model: 'Codex 6.2-sol', provider: 'Codex' },
  { id: 'audio', role: 'Audio engineering', model: 'Codex 6.2-astra', provider: 'Codex' },
  { id: 'research', role: 'Research & modelling', model: 'Gemini 4 Neon', provider: 'Antigravity' },
  { id: 'test', role: 'Test engineering', model: 'Claude Sonnet 5.5', provider: 'Claude' },
  { id: 'review', role: 'Code review', model: 'Gemini 4 Carbon', provider: 'Antigravity' },
  { id: 'blocked', role: 'Attempted review', model: 'DeepSeek v4 Pro', provider: 'DeepSeek' },
] as const;

export type AgentId = (typeof agents)[number]['id'];

interface Task {
  id: string;
  agent: AgentId;
  label: string;
  start: number;
  end: number;
  blocked?: boolean;
}

// Seconds from the prompt at 13:22:33Z, per PROJECT_TIMELINE.csv correction EV-042.
// Intervals are assignment to completion notice, not measurements of active work.
export const tasks: readonly Task[] = [
  { id: 'T-001', agent: 'lead', label: 'Survey the environment', start: 38, end: 98 },
  { id: 'T-002', agent: 'lead', label: 'Check delegation capabilities', start: 107, end: 117 },
  { id: 'T-003', agent: 'lead', label: 'Set up the repository and research record', start: 132, end: 267 },
  { id: 'T-004', agent: 'audit', label: 'Freeze the rubric and verify the baseline', start: 289, end: 1020 },
  { id: 'T-005', agent: 'research', label: 'Research tools, assets and visual references', start: 306, end: 756 },
  { id: 'T-006', agent: 'audio', label: 'Build and test the Web Audio engine', start: 1263, end: 1777 },
  { id: 'T-007', agent: 'research', label: 'Model and rig procedural fish characters', start: 1285, end: 3098 },
  { id: 'T-008', agent: 'test', label: 'Write and run the unit and browser tests', start: 3345, end: 3703 },
  { id: 'T-009', agent: 'audit', label: 'Audit the first playable checkpoint', start: 3370, end: 4936 },
  { id: 'T-010', agent: 'blocked', label: 'Review attempt stopped by provider balance', start: 4018, end: 4039, blocked: true },
  { id: 'T-011', agent: 'review', label: 'Review code for correctness and performance', start: 4058, end: 5111 },
  { id: 'T-012', agent: 'audio', label: 'Address audio findings from review', start: 7364, end: 7718 },
  { id: 'T-013', agent: 'audit', label: 'Audit the final candidate', start: 11075, end: 12571 },
];

// Timestamped activity in the lead's lane where the record gives an event but no task interval.
// Sources: PROJECT_TIMELINE.csv EV-015, EV-028 and EV-030, then commit 038ad59.
export const leadCheckpoints = [
  { elapsed: 3309, label: 'Tagged the first playable build' },
  { elapsed: 8430, label: 'Merged the first review fixes' },
  { elapsed: 8938, label: 'Froze game code for the final candidate' },
  { elapsed: 14330, label: 'Committed changes in response to the final audit' },
] as const;
