import type { DayRating, MealEntry, MealSlot } from './types';

export interface WeightTrendPoint {
  date: string;
  weightKg: number;
  rollingAvgKg: number;
}

export interface HistorySearchResult {
  date: string;
  score?: number;
  totalKcal: number;
  totalProtein: number;
  matchedNote?: string;
  matchedMeals: string[];
}

/**
 * Returns up to `limit` unique recent meals (deduplicated by normalized label,
 * keeping the most recent entry's values), sorted with matching `slot` first
 * and then most recent `updatedAt` / `date`.
 */
export function getRecentMeals(
  meals: MealEntry[],
  slot: MealSlot,
  limit = 8
): MealEntry[] {
  const byLabel = new Map<string, MealEntry>();

  for (const meal of meals) {
    if (meal.deletedAt) continue;
    const normalized = meal.label.trim().toLowerCase();
    if (!normalized) continue;

    const existing = byLabel.get(normalized);
    if (!existing) {
      byLabel.set(normalized, meal);
    } else {
      const mealTs = meal.updatedAt || meal.createdAt || meal.date;
      const existingTs = existing.updatedAt || existing.createdAt || existing.date;
      if (mealTs > existingTs) {
        byLabel.set(normalized, meal);
      }
    }
  }

  return Array.from(byLabel.values())
    .sort((a, b) => {
      const aMatch = a.slot === slot ? 0 : 1;
      const bMatch = b.slot === slot ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      const aTs = a.updatedAt || a.createdAt || a.date;
      const bTs = b.updatedAt || b.createdAt || b.date;
      return bTs.localeCompare(aTs);
    })
    .slice(0, limit);
}

/**
 * Computes chronological weight trend points with a rolling average over the
 * last `window` weigh-ins (default 7). Skips deleted entries and days without
 * a valid `weightKg`.
 */
export function computeWeightTrend(
  ratings: DayRating[],
  window = 7
): WeightTrendPoint[] {
  const valid = ratings
    .filter((r) => !r.deletedAt && typeof r.weightKg === 'number' && Number.isFinite(r.weightKg) && r.weightKg > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  return valid.map((entry, idx) => {
    const start = Math.max(0, idx - window + 1);
    const slice = valid.slice(start, idx + 1);
    const sum = slice.reduce((acc, item) => acc + (item.weightKg as number), 0);
    const rollingAvgKg = Math.round((sum / slice.length) * 10) / 10;
    return {
      date: entry.date,
      weightKg: Math.round((entry.weightKg as number) * 10) / 10,
      rollingAvgKg,
    };
  });
}

/**
 * Case-insensitive substring search across all non-deleted meal labels and
 * DayRating notes. Includes meal-only days with no rating. Returns matches
 * sorted newest-date first.
 */
export function searchHistory(
  query: string,
  meals: MealEntry[],
  ratings: DayRating[]
): HistorySearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const mealsByDate = new Map<string, MealEntry[]>();
  const allDates = new Set<string>();

  for (const m of meals) {
    if (m.deletedAt) continue;
    allDates.add(m.date);
    const arr = mealsByDate.get(m.date);
    if (arr) arr.push(m);
    else mealsByDate.set(m.date, [m]);
  }

  const ratingByDate = new Map<string, DayRating>();
  for (const r of ratings) {
    if (r.deletedAt) continue;
    allDates.add(r.date);
    ratingByDate.set(r.date, r);
  }

  const results: HistorySearchResult[] = [];

  for (const date of allDates) {
    const dayMeals = mealsByDate.get(date) ?? [];
    const rating = ratingByDate.get(date);

    const matchedMeals = dayMeals
      .filter((m) => m.label.toLowerCase().includes(q))
      .map((m) => m.label);

    const noteMatches = Boolean(rating?.note && rating.note.toLowerCase().includes(q));

    if (matchedMeals.length === 0 && !noteMatches) continue;

    results.push({
      date,
      score: typeof rating?.score === 'number' ? rating.score : undefined,
      totalKcal: dayMeals.reduce((s, m) => s + m.calories, 0),
      totalProtein: dayMeals.reduce((s, m) => s + m.protein, 0),
      matchedNote: noteMatches ? rating?.note : undefined,
      matchedMeals,
    });
  }

  return results.sort((a, b) => b.date.localeCompare(a.date));
}
