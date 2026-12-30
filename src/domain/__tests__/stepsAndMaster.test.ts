import { describe, expect, it } from 'vitest';
import { DEFAULT_GOAL_CONFIG, gradeSteps, resolveStepGoal } from '../goals';
import {
  buildDailyStats,
  computeMasterDayGrade,
  computeMoodCorrelation,
  computeRollingTrend,
  computeStreaksAndHitRate,
  mergeStepsIntoRating,
} from '../stats';
import type { DayRating, GoalConfig, MealEntry } from '../types';

describe('Task 1: Step goals, Master Grid scoring & non-destructive step merge', () => {
  it('resolveStepGoal falls back to 10000 when defaultStepGoal and stepSplits are absent', () => {
    const legacyConfig: GoalConfig = {
      defaultCalorieGoal: { targetCalories: 2200, mode: 'cut' },
      calorieSplits: [],
      defaultProteinGoal: { targetProtein: 150 },
      proteinSplits: [],
      tolerancePct: 10,
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    expect(resolveStepGoal('2026-05-10', legacyConfig)).toBe(10000);
  });

  it('resolveStepGoal honors defaultStepGoal and date-range stepSplits', () => {
    const config: GoalConfig = {
      ...DEFAULT_GOAL_CONFIG,
      defaultStepGoal: { targetSteps: 8000 },
      stepSplits: [
        {
          id: 'sp-1',
          startDate: '2026-06-01',
          endDate: '2026-06-30',
          targetSteps: 12000,
          label: 'Summer cut',
          updatedAt: '2026-05-20T00:00:00.000Z',
        },
        {
          id: 'sp-2',
          startDate: '2026-06-15',
          endDate: '2026-06-20',
          targetSteps: 6000,
          label: 'Recovery week',
          updatedAt: '2026-06-10T00:00:00.000Z',
        },
      ],
    };

    expect(resolveStepGoal('2026-05-31', config)).toBe(8000);
    expect(resolveStepGoal('2026-06-05', config)).toBe(12000);
    // Most recently updated covering split wins on overlap
    expect(resolveStepGoal('2026-06-17', config)).toBe(6000);
  });

  it('gradeSteps grades >= target green, within tolerancePct amber, below red', () => {
    expect(gradeSteps(10000, 10000, 10).status).toBe('green');
    expect(gradeSteps(12500, 10000, 10).status).toBe('green');
    expect(gradeSteps(9000, 10000, 10).status).toBe('amber');
    expect(gradeSteps(9500, 10000, 10).status).toBe('amber');
    expect(gradeSteps(8999, 10000, 10).status).toBe('red');
    expect(gradeSteps(0, 10000, 10).status).toBe('red');
  });

  it('computeMasterDayGrade averages only logged pillars and never penalizes unlogged metrics', () => {
    // 0 pillars logged
    expect(computeMasterDayGrade({})).toEqual({
      status: null,
      loggedCount: 0,
      score: null,
    });

    // Review focus #1: mood green, cal green, prot green, steps undefined -> green (1.0)
    expect(
      computeMasterDayGrade({
        mood: 'green',
        calories: 'green',
        protein: 'green',
        steps: undefined,
      })
    ).toEqual({
      status: 'green',
      loggedCount: 3,
      score: 1,
    });

    // Boundary checks: >= 0.75 green, >= 0.40 amber, < 0.40 red
    // 3 green + 1 red = 3/4 = 0.75 -> green
    expect(
      computeMasterDayGrade({
        mood: 'green',
        calories: 'green',
        protein: 'green',
        steps: 'red',
      }).status
    ).toBe('green');

    // 1 green + 1 amber + 1 red = 1.5/3 = 0.50 -> amber
    expect(
      computeMasterDayGrade({
        mood: 'green',
        calories: 'amber',
        protein: 'red',
      }).status
    ).toBe('amber');

    // 1 amber + 1 red = 0.5/2 = 0.25 -> red
    expect(
      computeMasterDayGrade({
        calories: 'amber',
        steps: 'red',
      }).status
    ).toBe('red');
  });

  it('mergeStepsIntoRating preserves score, note, and weightKg', () => {
    const existing: DayRating = {
      date: '2026-06-10',
      score: 8,
      note: 'Great run',
      weightKg: 74.1,
      updatedAt: '2026-06-10T08:00:00.000Z',
    };
    const merged = mergeStepsIntoRating('2026-06-10', existing, 8500, '2026-06-10T18:00:00.000Z');
    expect(merged).toEqual({
      date: '2026-06-10',
      score: 8,
      note: 'Great run',
      weightKg: 74.1,
      steps: 8500,
      updatedAt: '2026-06-10T18:00:00.000Z',
    });

    // Creates a fresh DayRating when none exists yet
    const fresh = mergeStepsIntoRating('2026-06-11', null, 11200, '2026-06-11T19:00:00.000Z');
    expect(fresh).toEqual({
      date: '2026-06-11',
      note: '',
      steps: 11200,
      updatedAt: '2026-06-11T19:00:00.000Z',
    });
    expect(fresh.score).toBeUndefined();
    expect(fresh.weightKg).toBeUndefined();
  });

  it('buildDailyStats, streaks, rolling trend, and mood correlation support steps and all mode', () => {
    const meals: MealEntry[] = [
      {
        id: 'm1',
        date: '2026-06-01',
        slot: 'lunch',
        label: 'Bowl',
        calories: 2000,
        protein: 160,
        createdAt: '2026-06-01T12:00:00Z',
        updatedAt: '2026-06-01T12:00:00Z',
      },
      {
        id: 'm2',
        date: '2026-06-02',
        slot: 'lunch',
        label: 'Bowl',
        calories: 2100,
        protein: 155,
        createdAt: '2026-06-02T12:00:00Z',
        updatedAt: '2026-06-02T12:00:00Z',
      },
    ];
    const ratings: DayRating[] = [
      { date: '2026-06-01', score: 9, steps: 11000, note: '', updatedAt: '2026-06-01T20:00:00Z' },
      { date: '2026-06-02', score: 6, steps: 5000, note: '', updatedAt: '2026-06-02T20:00:00Z' },
    ];

    const days = buildDailyStats(['2026-06-01', '2026-06-02'], meals, ratings, DEFAULT_GOAL_CONFIG);
    expect(days[0].steps).toBe(11000);
    expect(days[0].stepGrade?.status).toBe('green');
    expect(days[0].masterGrade.status).toBe('green');
    expect(days[1].stepGrade?.status).toBe('red');

    const stepStreaks = computeStreaksAndHitRate(days, 'steps');
    expect(stepStreaks.hitCount).toBe(1);
    expect(stepStreaks.loggedCount).toBe(2);
    expect(stepStreaks.hitRatePct).toBe(50);

    const allStreaks = computeStreaksAndHitRate(days, 'all');
    expect(allStreaks.loggedCount).toBe(2);

    const trend = computeRollingTrend(days, 7);
    expect(trend[0].steps).toBe(11000);
    expect(trend[1].rollingSteps).toBe(8000);
    expect(trend[0].stepTarget).toBe(10000);

    const corr = computeMoodCorrelation(days);
    expect(corr.stepHitAvg).toBe(9);
    expect(corr.stepMissAvg).toBe(6);
  });
});
