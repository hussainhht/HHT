import { describe, expect, it } from 'vitest';
import { agents, tasks } from './agents';
import { bugCountsAt, bugs } from './bugs';
import { passedStages, testStages } from './test-evidence';
import { duration, formatElapsed, milestoneAt, milestones, plotWidth, plotX } from './timeline';

describe('Devil Patrick evidence', () => {
  it('reproduces the 35-report snapshot and its cross-model share', () => {
    const counts = bugCountsAt(duration);
    expect(counts).toEqual({ total: 35, different: 26, same: 8, process: 1 });
    expect(Math.round((100 * counts.different) / counts.total)).toBe(74);
    expect(new Set(bugs.map(([id]) => id)).size).toBe(35);
  });

  it('accumulates reports only when their recorded time has elapsed', () => {
    expect(bugCountsAt(0).total).toBe(0);
    expect(bugCountsAt(1346).total).toBe(0);
    expect(bugCountsAt(1347).total).toBe(1);
    expect(bugCountsAt(3682).different).toBe(0);
    expect(bugCountsAt(3683).different).toBe(4);
  });

  it('reproduces the accepted build test totals', () => {
    expect([testStages.unit.checks, testStages.gameplay.checks, testStages.ui.checks, testStages.regression.checks])
      .toEqual([74, 18, 9, 14]);
    expect(passedStages).toBe(9);
    expect(Object.keys(testStages)).toHaveLength(9);
  });

  it('keeps recorded task intervals inside the experiment and mapped to known roles', () => {
    expect(agents.filter((agent) => agent.id !== 'blocked')).toHaveLength(6);
    expect(tasks.filter((task) => task.blocked).map((task) => task.agent)).toEqual(['blocked']);
    for (const task of tasks) {
      expect(agents.some((agent) => agent.id === task.agent)).toBe(true);
      expect(task.start).toBeGreaterThanOrEqual(0);
      expect(task.end).toBeGreaterThan(task.start);
      expect(task.end).toBeLessThanOrEqual(duration);
    }
  });
});

describe('Devil Patrick timeline', () => {
  it('scales linearly and clamps to the ends of the SVG plot', () => {
    expect(plotX(-1)).toBe(0);
    expect(plotX(duration / 2)).toBe(plotWidth / 2);
    expect(plotX(duration)).toBe(plotWidth);
    expect(plotX(duration + 60)).toBe(plotWidth);
  });

  it('uses the four published times and updates each label on its boundary', () => {
    expect(milestones.map(({ elapsed }) => formatElapsed(elapsed))).toEqual([
      '0:55:00', '3:31:00', '4:05:00', '5:12:00',
    ]);
    expect(milestoneAt(0)).toBeUndefined();
    expect(milestoneAt(55 * 60 - 1)).toBeUndefined();
    expect(milestoneAt(55 * 60)?.label).toBe('First playable');
    expect(milestoneAt(duration)?.label).toBe('Close-out');
  });
});
