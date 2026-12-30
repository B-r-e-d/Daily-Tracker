import { describe, expect, it } from 'vitest';
import { computeWeightTrend, getRecentMeals, searchHistory } from '../qol';
import { buildDailyStats, computeMoodCorrelation } from '../stats';
import { DEFAULT_GOAL_CONFIG } from '../goals';
import type { DayRating, MealEntry } from '../types';

function makeMeal(overrides: Partial<MealEntry> & { id: string; date: string; label: string }): MealEntry {
  return {
    slot: 'breakfast',
    calories: 400,
    protein: 30,
    createdAt: `${overrides.date}T08:00:00.000Z`,
    updatedAt: `${overrides.date}T08:00:00.000Z`,
    ...overrides,
  };
}

describe('getRecentMeals', () => {
  it('deduplicates repeated labels (keeping latest), prioritizes matching slot, and excludes soft-deleted meals', () => {
    const meals: MealEntry[] = [
      makeMeal({
        id: 'm1',
        date: '2026-12-20',
        slot: 'breakfast',
        label: 'Greek Yogurt & Oats',
        calories: 420,
        protein: 32,
        updatedAt: '2026-12-20T08:00:00.000Z',
      }),
      makeMeal({
        id: 'm2',
        date: '2026-12-28',
        slot: 'breakfast',
        label: '  greek yogurt & oats ',
        calories: 480,
        protein: 38,
        updatedAt: '2026-12-28T08:00:00.000Z',
      }),
      makeMeal({
        id: 'm3',
        date: '2026-12-29',
        slot: 'lunch',
        label: 'Chicken Rice Bowl',
        calories: 650,
        protein: 52,
        updatedAt: '2026-12-29T13:00:00.000Z',
      }),
      makeMeal({
        id: 'm4',
        date: '2026-12-29',
        slot: 'breakfast',
        label: 'Deleted Toast',
        deletedAt: '2026-12-29T09:00:00.000Z',
      }),
      makeMeal({
        id: 'm5',
        date: '2026-12-27',
        slot: 'breakfast',
        label: '',
        photoId: 'p1',
      }),
    ];

    const recent = getRecentMeals(meals, 'breakfast', 8);

    // Matching slot ('breakfast') comes before 'lunch' even though lunch is newer
    expect(recent.map((m) => m.id)).toEqual(['m2', 'm3']);
    // Kept the most recent values for Greek Yogurt & Oats
    expect(recent[0].calories).toBe(480);
    expect(recent[0].protein).toBe(38);
  });
});

describe('computeWeightTrend', () => {
  it('skips days without weightKg, ignores deletedAt entries, and computes 7-day rolling average', () => {
    const ratings: DayRating[] = [
      { date: '2026-12-01', weightKg: 80.0, note: '', updatedAt: '2026-12-01T07:00:00.000Z' },
      { date: '2026-12-02', score: 8, note: 'No weigh-in', updatedAt: '2026-12-02T20:00:00.000Z' },
      { date: '2026-12-03', weightKg: 79.0, note: '', updatedAt: '2026-12-03T07:00:00.000Z' },
      { date: '2026-12-04', weightKg: 75.0, note: '', updatedAt: '2026-12-04T07:00:00.000Z', deletedAt: '2026-12-04T08:00:00.000Z' },
      { date: '2026-12-05', weightKg: 78.0, note: '', updatedAt: '2026-12-05T07:00:00.000Z' },
    ];

    const trend = computeWeightTrend(ratings, 7);

    expect(trend).toEqual([
      { date: '2026-12-01', weightKg: 80.0, rollingAvgKg: 80.0 },
      { date: '2026-12-03', weightKg: 79.0, rollingAvgKg: 79.5 },
      { date: '2026-12-05', weightKg: 78.0, rollingAvgKg: 79.0 },
    ]);
  });
});

describe('searchHistory', () => {
  it('matches meal labels and notes case-insensitively, including unrated meal-only days', () => {
    const meals: MealEntry[] = [
      makeMeal({ id: 'm1', date: '2026-12-10', slot: 'lunch', label: 'Chicken Biryani', calories: 750, protein: 42 }),
      makeMeal({ id: 'm2', date: '2026-12-10', slot: 'dinner', label: 'Dal Tadka', calories: 450, protein: 18 }),
      makeMeal({ id: 'm3', date: '2026-12-12', slot: 'breakfast', label: 'Oats', calories: 350, protein: 25 }),
      makeMeal({ id: 'm4', date: '2026-12-13', slot: 'lunch', label: 'Deleted Biryani', deletedAt: '2026-12-13T15:00:00.000Z' }),
    ];
    const ratings: DayRating[] = [
      { date: '2026-12-12', score: 9, note: 'Had great homemade biryani at dinner with family', updatedAt: '2026-12-12T21:00:00.000Z' },
    ];

    const results = searchHistory('BIRYANI', meals, ratings);

    // Most recent first: Dec 12 (matched note) and Dec 10 (matched meal, unrated)
    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({
      date: '2026-12-12',
      score: 9,
      totalKcal: 350,
      totalProtein: 25,
      matchedNote: 'Had great homemade biryani at dinner with family',
      matchedMeals: [],
    });
    expect(results[1]).toMatchObject({
      date: '2026-12-10',
      score: undefined,
      totalKcal: 1200,
      totalProtein: 60,
      matchedMeals: ['Chicken Biryani'],
    });
  });
});

describe('optional DayRating.score guards in stats', () => {
  it('treats weigh-in-only days (score === undefined) as neutral on moodGrade and excludes them from moodCorrelation', () => {
    const meals: MealEntry[] = [
      makeMeal({ id: 'm1', date: '2026-12-01', label: 'Meal A', calories: 1900, protein: 150 }),
      makeMeal({ id: 'm2', date: '2026-12-02', label: 'Meal B', calories: 1900, protein: 150 }),
    ];
    const ratings: DayRating[] = [
      { date: '2026-12-01', weightKg: 74.5, note: '', updatedAt: '2026-12-01T07:00:00.000Z' },
      { date: '2026-12-02', score: 9, weightKg: 74.2, note: 'Great!', updatedAt: '2026-12-02T20:00:00.000Z' },
    ];

    const days = buildDailyStats(['2026-12-01', '2026-12-02'], meals, ratings, DEFAULT_GOAL_CONFIG);
    expect(days[0].moodGrade).toBeNull();
    expect(days[0].rating?.weightKg).toBe(74.5);
    expect(days[1].moodGrade).toBe('green');

    const corr = computeMoodCorrelation(days);
    expect(corr.sampleCount).toBe(1);
    expect(corr.calHitAvg).toBe(9);
  });
});
