import { describe, it, expect } from 'vitest';
import {
  buildDailyStats,
  computeStreaksAndHitRate,
  computeRollingTrend,
  computeMoodCorrelation,
  computeMealSlotBreakdown,
} from '../stats';
import { DEFAULT_GOAL_CONFIG } from '../goals';
import type { DayRating, GoalConfig, MealEntry } from '../types';

const makeMeal = (date: string, slot: MealEntry['slot'], calories: number, protein: number, id: string): MealEntry => ({
  id,
  date,
  slot,
  label: `Meal ${id}`,
  calories,
  protein,
  createdAt: `${date}T12:00:00.000Z`,
  updatedAt: `${date}T12:00:00.000Z`,
});

describe('stats computation engine', () => {
  it('computes streaks and hit rates with gaps on unlogged days', () => {
    const config: GoalConfig = {
      ...DEFAULT_GOAL_CONFIG,
      defaultCalorieGoal: { targetCalories: 2000, mode: 'cut' },
      defaultProteinGoal: { targetProtein: 140 },
    };

    const dates = ['2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05'];
    const meals: MealEntry[] = [
      makeMeal('2026-05-01', 'lunch', 1900, 150, '1'), // hit both
      makeMeal('2026-05-02', 'lunch', 1950, 145, '2'), // hit both
      // 2026-05-03 unlogged -> breaks streak!
      makeMeal('2026-05-04', 'lunch', 2400, 150, '3'), // miss cal, hit prot
      makeMeal('2026-05-05', 'lunch', 1800, 160, '4'), // hit both
    ];

    const days = buildDailyStats(dates, meals, [], config);
    const calStreaks = computeStreaksAndHitRate(days, 'calories');
    expect(calStreaks.longestStreak).toBe(2);
    expect(calStreaks.currentStreak).toBe(1);
    expect(calStreaks.hitCount).toBe(3);
    expect(calStreaks.loggedCount).toBe(4);
    expect(calStreaks.hitRatePct).toBe(75);

    const protStreaks = computeStreaksAndHitRate(days, 'protein');
    expect(protStreaks.longestStreak).toBe(2);
    expect(protStreaks.currentStreak).toBe(2);
    expect(protStreaks.hitRatePct).toBe(100);
  });

  it('computes 7-day rolling trend with stepping target line across goal splits', () => {
    const config: GoalConfig = {
      ...DEFAULT_GOAL_CONFIG,
      defaultCalorieGoal: { targetCalories: 2000, mode: 'cut' },
      calorieSplits: [
        {
          id: 'bulk-split',
          startDate: '2026-05-03',
          endDate: '2026-05-10',
          targetCalories: 2700,
          mode: 'bulk',
          updatedAt: '2026-05-01T00:00:00.000Z',
        },
      ],
    };

    const dates = ['2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04'];
    const meals = [
      makeMeal('2026-05-01', 'lunch', 2000, 140, '1'),
      makeMeal('2026-05-02', 'lunch', 2200, 160, '2'),
      makeMeal('2026-05-03', 'lunch', 2700, 150, '3'),
      makeMeal('2026-05-04', 'lunch', 2700, 150, '4'),
    ];

    const days = buildDailyStats(dates, meals, [], config);
    const trend = computeRollingTrend(days, 7);
    expect(trend).toHaveLength(4);
    expect(trend[1].calorieTarget).toBe(2000);
    expect(trend[2].calorieTarget).toBe(2700);
    expect(trend[1].rollingCalories).toBe(2100);
    expect(trend[3].rollingCalories).toBe(2400);
  });

  it('computes mood correlation for calorie and protein hit vs miss days', () => {
    const config: GoalConfig = {
      ...DEFAULT_GOAL_CONFIG,
      defaultCalorieGoal: { targetCalories: 2000, mode: 'cut' },
      defaultProteinGoal: { targetProtein: 140 },
    };

    const dates = ['2026-05-01', '2026-05-02', '2026-05-03'];
    const meals = [
      makeMeal('2026-05-01', 'lunch', 1900, 150, '1'), // hit cal, hit prot
      makeMeal('2026-05-02', 'lunch', 2500, 150, '2'), // miss cal, hit prot
      makeMeal('2026-05-03', 'lunch', 2500, 90, '3'), // miss cal, miss prot
    ];
    const ratings: DayRating[] = [
      { date: '2026-05-01', score: 9, note: '', updatedAt: '' },
      { date: '2026-05-02', score: 6, note: '', updatedAt: '' },
      { date: '2026-05-03', score: 4, note: '', updatedAt: '' },
    ];

    const days = buildDailyStats(dates, meals, ratings, config);
    const corr = computeMoodCorrelation(days);
    expect(corr.calHitAvg).toBe(9);
    expect(corr.calMissAvg).toBe(5);
    expect(corr.protHitAvg).toBe(7.5);
    expect(corr.protMissAvg).toBe(4);
    expect(corr.sampleCount).toBe(3);
  });

  it('computes meal-slot calorie breakdown percentages and averages', () => {
    const meals = [
      makeMeal('2026-05-01', 'breakfast', 400, 30, '1'),
      makeMeal('2026-05-01', 'lunch', 600, 50, '2'),
      makeMeal('2026-05-01', 'dinner', 800, 50, '3'),
      makeMeal('2026-05-01', 'extra', 200, 20, '4'),
    ];
    const breakdown = computeMealSlotBreakdown(meals);
    const bySlot = Object.fromEntries(breakdown.map((b) => [b.slot, b]));
    expect(bySlot.breakfast.pct).toBe(20);
    expect(bySlot.lunch.pct).toBe(30);
    expect(bySlot.dinner.pct).toBe(40);
    expect(bySlot.extra.pct).toBe(10);
    expect(bySlot.dinner.avgKcal).toBe(800);
  });
});
