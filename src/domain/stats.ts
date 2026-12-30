import {
  gradeCalories,
  gradeMood,
  gradeProtein,
  gradeSteps,
  resolveCalorieGoal,
  resolveProteinGoal,
  resolveStepGoal,
} from './goals';
import type {
  CalorieGoal,
  DayRating,
  GoalConfig,
  GradeResult,
  GradeStatus,
  MealEntry,
  MealSlot,
} from './types';

export interface MasterDayGrade {
  status: GradeStatus | null;
  loggedCount: number;
  score: number | null;
}

export interface DailyStats {
  date: string;
  meals: MealEntry[];
  hasFood: boolean;
  calories: number;
  protein: number;
  calorieGoal: CalorieGoal;
  proteinTarget: number;
  calorieGrade: GradeResult | null;
  proteinGrade: GradeResult | null;
  rating: DayRating | null;
  moodGrade: GradeStatus | null;
  steps: number | null;
  stepTarget: number;
  stepGrade: GradeResult | null;
  masterGrade: MasterDayGrade;
}

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  hitCount: number;
  loggedCount: number;
  hitRatePct: number;
}

export interface TrendPoint {
  date: string;
  shortDate: string;
  calories: number | null;
  protein: number | null;
  steps: number | null;
  mood: number | null;
  rollingCalories: number | null;
  rollingProtein: number | null;
  rollingSteps: number | null;
  rollingMood: number | null;
  calorieTarget: number;
  proteinTarget: number;
  stepTarget: number;
  moodTarget: number;
}

export interface MoodCorrelation {
  calHitAvg: number | null;
  calMissAvg: number | null;
  protHitAvg: number | null;
  protMissAvg: number | null;
  stepHitAvg: number | null;
  stepMissAvg: number | null;
  sampleCount: number;
}

const GRADE_SCORE_MAP: Record<GradeStatus, number> = {
  green: 1.0,
  amber: 0.5,
  red: 0.0,
};

export function computeMasterDayGrade(input: {
  mood?: GradeStatus;
  calories?: GradeStatus;
  protein?: GradeStatus;
  steps?: GradeStatus;
}): MasterDayGrade {
  const pillars: GradeStatus[] = [];
  if (input.mood) pillars.push(input.mood);
  if (input.calories) pillars.push(input.calories);
  if (input.protein) pillars.push(input.protein);
  if (input.steps) pillars.push(input.steps);

  if (pillars.length === 0) {
    return { status: null, loggedCount: 0, score: null };
  }

  const total = pillars.reduce((sum, status) => sum + GRADE_SCORE_MAP[status], 0);
  const avgScore = total / pillars.length;
  const rounded = Math.round(avgScore * 1000) / 1000;

  let status: GradeStatus;
  if (avgScore >= 0.75) {
    status = 'green';
  } else if (avgScore >= 0.4) {
    status = 'amber';
  } else {
    status = 'red';
  }

  return {
    status,
    loggedCount: pillars.length,
    score: rounded,
  };
}

export function mergeStepsIntoRating(
  date: string,
  existing: DayRating | null | undefined,
  steps: number | undefined,
  updatedAt = new Date().toISOString()
): DayRating {
  const base: DayRating = existing
    ? { ...existing, date, updatedAt }
    : { date, note: '', updatedAt };

  // Clear soft-delete tombstone if we are actively recording steps for this date
  if (base.deletedAt) {
    delete base.deletedAt;
  }

  if (typeof steps === 'number' && Number.isFinite(steps) && steps >= 0) {
    base.steps = Math.round(steps);
  } else {
    delete base.steps;
  }

  return base;
}

export function buildDailyStats(
  dates: string[],
  meals: MealEntry[],
  ratings: DayRating[],
  config: GoalConfig
): DailyStats[] {
  const mealsByDate = new Map<string, MealEntry[]>();
  for (const m of meals) {
    if (m.deletedAt) continue;
    const arr = mealsByDate.get(m.date);
    if (arr) arr.push(m);
    else mealsByDate.set(m.date, [m]);
  }

  const ratingByDate = new Map<string, DayRating>();
  for (const r of ratings) {
    if (!r.deletedAt) ratingByDate.set(r.date, r);
  }

  return dates.map((date) => {
    const dayMeals = mealsByDate.get(date) ?? [];
    const hasFood = dayMeals.length > 0;
    const calories = dayMeals.reduce((s, m) => s + m.calories, 0);
    const protein = dayMeals.reduce((s, m) => s + m.protein, 0);
    const calorieGoal = resolveCalorieGoal(date, config);
    const proteinTarget = resolveProteinGoal(date, config);
    const stepTarget = resolveStepGoal(date, config);
    const rating = ratingByDate.get(date) ?? null;

    const calorieGrade = hasFood ? gradeCalories(calories, calorieGoal, config.tolerancePct) : null;
    const proteinGrade = hasFood ? gradeProtein(protein, proteinTarget, config.tolerancePct) : null;
    const moodGrade = rating && typeof rating.score === 'number' ? gradeMood(rating.score) : null;
    const steps = rating && typeof rating.steps === 'number' ? rating.steps : null;
    const stepGrade = steps !== null ? gradeSteps(steps, stepTarget, config.tolerancePct) : null;

    const masterGrade = computeMasterDayGrade({
      mood: moodGrade ?? undefined,
      calories: calorieGrade?.status,
      protein: proteinGrade?.status,
      steps: stepGrade?.status,
    });

    return {
      date,
      meals: dayMeals,
      hasFood,
      calories,
      protein,
      calorieGoal,
      proteinTarget,
      calorieGrade,
      proteinGrade,
      rating,
      moodGrade,
      steps,
      stepTarget,
      stepGrade,
      masterGrade,
    };
  });
}

function getMetricStatus(
  d: DailyStats,
  targetType: 'calories' | 'protein' | 'steps' | 'mood' | 'all'
): GradeStatus | null {
  if (targetType === 'calories') return d.hasFood ? (d.calorieGrade?.status ?? null) : null;
  if (targetType === 'protein') return d.hasFood ? (d.proteinGrade?.status ?? null) : null;
  if (targetType === 'steps') return d.steps !== null ? (d.stepGrade?.status ?? null) : null;
  if (targetType === 'mood') {
    if (!d.rating || typeof d.rating.score !== 'number') return null;
    return d.rating.score >= 7 ? 'green' : d.rating.score >= 5 ? 'amber' : 'red';
  }
  return d.masterGrade.status;
}

export function computeStreaksAndHitRate(
  days: DailyStats[],
  targetType: 'calories' | 'protein' | 'steps' | 'mood' | 'all'
): StreakSummary {
  let longest = 0;
  let running = 0;
  let hitCount = 0;
  let loggedCount = 0;

  for (const d of days) {
    const status = getMetricStatus(d, targetType);
    if (!status) {
      running = 0;
      continue;
    }
    loggedCount += 1;
    if (status === 'green') {
      hitCount += 1;
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  // Current streak walks backwards from the last logged day in the sequence
  let currentStreak = 0;
  let lastLoggedIdx = -1;
  for (let i = days.length - 1; i >= 0; i--) {
    if (getMetricStatus(days[i], targetType) !== null) {
      lastLoggedIdx = i;
      break;
    }
  }
  if (lastLoggedIdx >= 0) {
    for (let i = lastLoggedIdx; i >= 0; i--) {
      const status = getMetricStatus(days[i], targetType);
      if (status === 'green') {
        currentStreak += 1;
      } else {
        break;
      }
    }
  }

  return {
    currentStreak,
    longestStreak: longest,
    hitCount,
    loggedCount,
    hitRatePct: loggedCount > 0 ? Math.round((hitCount / loggedCount) * 100) : 0,
  };
}

export function computeRollingTrend(days: DailyStats[], windowSize = 7): TrendPoint[] {
  return days.map((d, idx) => {
    const start = Math.max(0, idx - windowSize + 1);
    const windowDays = days.slice(start, idx + 1);
    const foodSlice = windowDays.filter((item) => item.hasFood);
    const stepSlice = windowDays.filter((item) => item.steps !== null);
    const moodSlice = windowDays.filter(
      (item) => item.rating && typeof item.rating.score === 'number'
    );

    const rollingCalories =
      foodSlice.length > 0
        ? Math.round(foodSlice.reduce((s, item) => s + item.calories, 0) / foodSlice.length)
        : null;
    const rollingProtein =
      foodSlice.length > 0
        ? Math.round(foodSlice.reduce((s, item) => s + item.protein, 0) / foodSlice.length)
        : null;
    const rollingSteps =
      stepSlice.length > 0
        ? Math.round(stepSlice.reduce((s, item) => s + (item.steps ?? 0), 0) / stepSlice.length)
        : null;
    const rollingMood =
      moodSlice.length > 0
        ? Math.round(
            (moodSlice.reduce((s, item) => s + (item.rating?.score ?? 0), 0) / moodSlice.length) *
              10
          ) / 10
        : null;

    return {
      date: d.date,
      shortDate: d.date.slice(5),
      calories: d.hasFood ? d.calories : null,
      protein: d.hasFood ? d.protein : null,
      steps: d.steps,
      mood: d.rating && typeof d.rating.score === 'number' ? d.rating.score : null,
      rollingCalories,
      rollingProtein,
      rollingSteps,
      rollingMood,
      calorieTarget: d.calorieGoal.targetCalories,
      proteinTarget: d.proteinTarget,
      stepTarget: d.stepTarget,
      moodTarget: 7,
    };
  });
}

function avg(values: number[]): number | null {
  if (values.length === 0) return null;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  return Math.round(mean * 10) / 10;
}

export function computeMoodCorrelation(days: DailyStats[]): MoodCorrelation {
  const calHit: number[] = [];
  const calMiss: number[] = [];
  const protHit: number[] = [];
  const protMiss: number[] = [];
  const stepHit: number[] = [];
  const stepMiss: number[] = [];
  let sampleCount = 0;

  for (const d of days) {
    if (!d.rating || typeof d.rating.score !== 'number') continue;
    const hasAnyGoalData = d.hasFood || d.steps !== null;
    if (!hasAnyGoalData) continue;
    sampleCount += 1;

    if (d.hasFood) {
      if (d.calorieGrade?.status === 'green') calHit.push(d.rating.score);
      else calMiss.push(d.rating.score);

      if (d.proteinGrade?.status === 'green') protHit.push(d.rating.score);
      else protMiss.push(d.rating.score);
    }

    if (d.steps !== null) {
      if (d.stepGrade?.status === 'green') stepHit.push(d.rating.score);
      else stepMiss.push(d.rating.score);
    }
  }

  return {
    calHitAvg: avg(calHit),
    calMissAvg: avg(calMiss),
    protHitAvg: avg(protHit),
    protMissAvg: avg(protMiss),
    stepHitAvg: avg(stepHit),
    stepMissAvg: avg(stepMiss),
    sampleCount,
  };
}

export function computeMealSlotBreakdown(
  meals: MealEntry[]
): Array<{ slot: MealSlot; avgKcal: number; pct: number }> {
  const slots: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'extra'];
  const activeMeals = meals.filter((m) => !m.deletedAt);
  const distinctDays = new Set(activeMeals.map((m) => m.date)).size;
  const totalKcal = activeMeals.reduce((s, m) => s + m.calories, 0);

  return slots.map((slot) => {
    const slotKcal = activeMeals
      .filter((m) => m.slot === slot)
      .reduce((s, m) => s + m.calories, 0);
    return {
      slot,
      avgKcal: distinctDays > 0 ? Math.round(slotKcal / distinctDays) : 0,
      pct: totalKcal > 0 ? Math.round((slotKcal / totalKcal) * 100) : 0,
    };
  });
}

/**
 * Computes continuous 0..1 progress across all logged pillars for a day
 * (Mood, Calories, Protein, Steps) for smooth Week view display.
 */
export function computeContinuousMasterProgress(day: DailyStats): number | null {
  const ratios: number[] = [];

  if (day.rating && typeof day.rating.score === 'number') {
    ratios.push(Math.min(1, Math.max(0, day.rating.score / 10)));
  }

  if (day.hasFood) {
    const calTarget = Math.max(1, day.calorieGoal.targetCalories);
    if (day.calorieGoal.mode === 'cut') {
      const calRatio =
        day.calories <= calTarget
          ? 1
          : Math.max(0, 1 - (day.calories - calTarget) / calTarget);
      ratios.push(calRatio);
    } else {
      ratios.push(Math.min(1, Math.max(0, day.calories / calTarget)));
    }

    const protTarget = Math.max(1, day.proteinTarget);
    ratios.push(Math.min(1, Math.max(0, day.protein / protTarget)));
  }

  if (typeof day.steps === 'number') {
    const stepTarget = Math.max(1, day.stepTarget);
    ratios.push(Math.min(1, Math.max(0, day.steps / stepTarget)));
  }

  if (ratios.length === 0) return null;
  const avgRatio = ratios.reduce((sum, r) => sum + r, 0) / ratios.length;
  return Math.min(1, Math.max(0, avgRatio));
}
