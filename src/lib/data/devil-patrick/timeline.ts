// Sources: Devil-Patrick research/PROJECT_TIMELINE.csv (EV-015, EV-042),
// FINAL_EXPERIMENT_REPORT.md and commits fac8a38, 879b019, 01bebb7 and 3f65e08.
// Milestone positions use the published minute marks in the portfolio content.
export const milestones = [
  { elapsed: 55 * 60, time: '0:55', label: 'First playable', note: 'First playable checkpoint' },
  { elapsed: 211 * 60, time: '3:31', label: 'Independent audit', note: 'Accepted with conditions' },
  { elapsed: 245 * 60, time: '4:05', label: 'Accepted build', note: 'Final saved test suite' },
  { elapsed: 312 * 60, time: '5:12', label: 'Close-out', note: 'Evidence archive commit' },
] as const;

export const duration = milestones[3].elapsed;
export const plotWidth = 1000;

export function clampElapsed(seconds: number): number {
  return Math.max(0, Math.min(duration, Math.round(seconds)));
}

export function plotX(seconds: number): number {
  return (clampElapsed(seconds) / duration) * plotWidth;
}

export function formatElapsed(seconds: number): string {
  const elapsed = clampElapsed(seconds);
  const hours = Math.floor(elapsed / 3600);
  const minutes = Math.floor(elapsed / 60) % 60;
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
}

export function milestoneAt(seconds: number) {
  return milestones.findLast((milestone) => milestone.elapsed <= seconds);
}
