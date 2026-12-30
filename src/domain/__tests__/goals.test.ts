import { describe, it, expect } from 'vitest';
import {
  resolveCalorieGoal,
  resolveProteinGoal,
  findOverlappingSplits,
  gradeCalories,
  gradeProtein,
  gradeMood,
  DEFAULT_GOAL_CONFIG,
} from '../goals';
import type { GoalConfig } from '../types';

describe('domain goals & grading', () => {
  it('grades Cut mode: <= target green, +5% amber (tol 10%), +15% red', () => {
    const goal = { targetCalories: 2000, mode: 'cut' as const };
    expect(gradeCalories(1900, goal, 10).status).toBe('green');
    expect(gradeCalories(2000, goal, 10).status).toBe('green');
    expect(gradeCalories(2100, goal, 10).status).toBe('amber');
    expect(gradeCalories(2300, goal, 10).status).toBe('red');
  });

  it('grades Bulk mode: >= target green, -5% amber (tol 10%), -15% red', () => {
    const goal = { targetCalories: 2800, mode: 'bulk' as const };
    expect(gradeCalories(2900, goal, 10).status).toBe('green');
    expect(gradeCalories(2800, goal, 10).status).toBe('green');
    expect(gradeCalories(2660, goal, 10).status).toBe('amber');
    expect(gradeCalories(2380, goal, 10).status).toBe('red');
  });

  it('grades Protein: >= target green, 92% amber, 70% red', () => {
    expect(gradeProtein(160, 150, 10).status).toBe('green');
    expect(gradeProtein(150, 150, 10).status).toBe('green');
    expect(gradeProtein(138, 150, 10).status).toBe('amber');
    expect(gradeProtein(105, 150, 10).status).toBe('red');
  });

  it('grades Mood 1-10 into green (8-10), amber (5-7), red (1-4)', () => {
    expect(gradeMood(10)).toBe('green');
    expect(gradeMood(8)).toBe('green');
    expect(gradeMood(7)).toBe('amber');
    expect(gradeMood(5)).toBe('amber');
    expect(gradeMood(4)).toBe('red');
    expect(gradeMood(1)).toBe('red');
  });

  it('resolves overlapping splits deterministically to the most recently updated split', () => {
    const config: GoalConfig = {
      ...DEFAULT_GOAL_CONFIG,
      defaultCalorieGoal: { targetCalories: 2200, mode: 'cut' },
      calorieSplits: [
        {
          id: 's1',
          startDate: '2026-01-01',
          endDate: '2026-06-30',
          targetCalories: 1900,
          mode: 'cut',
          updatedAt: '2026-01-01T10:00:00.000Z',
        },
        {
          id: 's2',
          startDate: '2026-03-01',
          endDate: '2026-04-30',
          targetCalories: 2600,
          mode: 'bulk',
          updatedAt: '2026-02-28T10:00:00.000Z',
        },
      ],
      proteinSplits: [
        {
          id: 'p1',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
          targetProtein: 170,
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    };

    expect(resolveCalorieGoal('2026-03-15', config)).toEqual({
      targetCalories: 2600,
      mode: 'bulk',
    });
    expect(resolveCalorieGoal('2026-05-15', config)).toEqual({
      targetCalories: 1900,
      mode: 'cut',
    });
    expect(resolveCalorieGoal('2026-08-01', config)).toEqual({
      targetCalories: 2200,
      mode: 'cut',
    });
    expect(resolveProteinGoal('2026-02-10', config)).toBe(170);
    expect(resolveProteinGoal('2026-05-10', config)).toBe(DEFAULT_GOAL_CONFIG.defaultProteinGoal.targetProtein);

    expect(findOverlappingSplits(config.calorieSplits)).toEqual([['s1', 's2']]);
  });
});
