// Sources: Devil-Patrick research/TEST_RESULTS.csv, research/audit/INDEPENDENT_TEST_RESULTS.csv
// (earlier candidate checks), and the accepted 01bebb7 run-all_2026-12-05T17-27-53-946Z_summary.json.
// The accepted SHA's saved summary supplies the stage results and final check counts.
interface Stage {
  label: string;
  passed: boolean;
  checks?: number;
}

export const testStages = {
  build: { label: 'Build', passed: true },
  unit: { label: 'Unit', passed: true, checks: 74 },
  smoke: { label: 'Smoke', passed: true },
  gameplay: { label: 'Gameplay', passed: true, checks: 18 },
  ui: { label: 'UI', passed: true, checks: 9 },
  regression: { label: 'Regression', passed: true, checks: 14 },
  leak: { label: 'Leak probe', passed: true },
  audio: { label: 'Audio checks', passed: true },
  visibility: { label: 'Audio visibility', passed: true },
} as const satisfies Record<string, Stage>;

export const passedStages = Object.values(testStages).filter((stage) => stage.passed).length;
