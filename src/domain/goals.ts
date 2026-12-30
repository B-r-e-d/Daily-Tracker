import type { CalorieGoal, GoalConfig, GradeResult, GradeStatus } from './types';

export const DEFAULT_STEP_TARGET = 10000;

export const DEFAULT_GOAL_CONFIG: GoalConfig = {
  defaultCalorieGoal: {
    targetCalories: 2200,
    mode: 'cut',
  },
  calorieSplits: [],
  defaultProteinGoal: {
    targetProtein: 150,
  },
  proteinSplits: [],
  defaultStepGoal: {
    targetSteps: DEFAULT_STEP_TARGET,
  },
  stepSplits: [],
  tolerancePct: 10,
  updatedAt: new Date(0).toISOString(),
};

function pickMostRecentCovering<T extends { startDate: string; endDate: string; updatedAt?: string }>(
  date: string,
  splits: T[]
): T | null {
  const covering = splits.filter((s) => s.startDate <= date && date <= s.endDate);
  if (covering.length === 0) return null;
  // Deterministic: highest updatedAt wins; tie-break by later index in array
  let winner = covering[0];
  for (let i = 1; i < covering.length; i++) {
    const cur = covering[i];
    const curTs = cur.updatedAt ?? '';
    const winTs = winner.updatedAt ?? '';
    if (curTs >= winTs) {
      winner = cur;
    }
  }
  return winner;
}

export function resolveCalorieGoal(date: string, config: GoalConfig): CalorieGoal {
  const split = pickMostRecentCovering(date, config.calorieSplits);
  if (split) {
    return { targetCalories: split.targetCalories, mode: split.mode };
  }
  return { ...config.defaultCalorieGoal };
}

export function resolveProteinGoal(date: string, config: GoalConfig): number {
  const split = pickMostRecentCovering(date, config.proteinSplits);
  if (split) {
    return split.targetProtein;
  }
  return config.defaultProteinGoal.targetProtein;
}

export function resolveStepGoal(date: string, config: GoalConfig): number {
  const split = pickMostRecentCovering(date, config.stepSplits ?? []);
  if (split) {
    return split.targetSteps;
  }
  return config.defaultStepGoal?.targetSteps ?? DEFAULT_STEP_TARGET;
}

export function findOverlappingSplits<T extends { id: string; startDate: string; endDate: string }>(
  splits: T[]
): Array<[string, string]> {
  const overlaps: Array<[string, string]> = [];
  for (let i = 0; i < splits.length; i++) {
    for (let j = i + 1; j < splits.length; j++) {
      const a = splits[i];
      const b = splits[j];
      if (a.startDate <= b.endDate && b.startDate <= a.endDate) {
        overlaps.push([a.id, b.id]);
      }
    }
  }
  return overlaps;
}

export function gradeCalories(actual: number, goal: CalorieGoal, tolerancePct: number): GradeResult {
  const target = Math.max(1, goal.targetCalories);
  const tol = Math.max(0, tolerancePct) / 100;
  const delta = actual - target;

  if (goal.mode === 'cut') {
    if (actual <= target) {
      const ratio = Math.min(1, actual / target);
      return { status: 'green', intensity: 0.55 + ratio * 0.45, delta };
    }
    const overRatio = (actual - target) / target;
    if (overRatio <= tol) {
      const frac = tol > 0 ? overRatio / tol : 1;
      return { status: 'amber', intensity: 0.45 + frac * 0.55, delta };
    }
    const redIntensity = Math.min(1, 0.55 + (overRatio - tol) * 2.5);
    return { status: 'red', intensity: redIntensity, delta };
  } else {
    // Bulk mode: >= target is green, within -tolerancePct is amber, below is red
    if (actual >= target) {
      const surplusRatio = Math.min(0.25, (actual - target) / target);
      return { status: 'green', intensity: 0.65 + (surplusRatio / 0.25) * 0.35, delta };
    }
    const underRatio = (target - actual) / target;
    if (underRatio <= tol) {
      const frac = tol > 0 ? underRatio / tol : 1;
      return { status: 'amber', intensity: 0.45 + frac * 0.55, delta };
    }
    const redIntensity = Math.min(1, 0.55 + (underRatio - tol) * 2.5);
    return { status: 'red', intensity: redIntensity, delta };
  }
}

export function gradeProtein(actual: number, target: number, tolerancePct: number): GradeResult {
  const safeTarget = Math.max(1, target);
  const tol = Math.max(0, tolerancePct) / 100;
  const delta = actual - safeTarget;

  if (actual >= safeTarget) {
    const extra = Math.min(0.25, (actual - safeTarget) / safeTarget);
    return { status: 'green', intensity: 0.65 + (extra / 0.25) * 0.35, delta };
  }
  const underRatio = (safeTarget - actual) / safeTarget;
  if (underRatio <= tol) {
    const frac = tol > 0 ? underRatio / tol : 1;
    return { status: 'amber', intensity: 0.45 + frac * 0.55, delta };
  }
  const redIntensity = Math.min(1, 0.55 + (underRatio - tol) * 2.2);
  return { status: 'red', intensity: redIntensity, delta };
}

export function gradeSteps(actual: number, target: number, tolerancePct: number): GradeResult {
  const safeTarget = Math.max(1, target);
  const tol = Math.max(0, tolerancePct) / 100;
  const delta = actual - safeTarget;

  if (actual >= safeTarget) {
    const extra = Math.min(0.25, (actual - safeTarget) / safeTarget);
    return { status: 'green', intensity: 0.65 + (extra / 0.25) * 0.35, delta };
  }
  const underRatio = (safeTarget - actual) / safeTarget;
  if (underRatio <= tol) {
    const frac = tol > 0 ? underRatio / tol : 1;
    return { status: 'amber', intensity: 0.45 + frac * 0.55, delta };
  }
  const redIntensity = Math.min(1, 0.55 + (underRatio - tol) * 2.2);
  return { status: 'red', intensity: redIntensity, delta };
}

export function gradeMood(score: number): GradeStatus {
  if (score >= 8) return 'green';
  if (score >= 5) return 'amber';
  return 'red';
}

export interface MoodColor {
  bg: string;
  fg: string;
  border: string;
}

const MOOD_COLOR_SCALE: Record<number, MoodColor> = {
  1: { bg: '#7F1D1D', fg: '#FFFFFF', border: '#991B1B' }, // deep dark red
  2: { bg: '#A62326', fg: '#FFFFFF', border: '#B91C1C' }, // dark crimson
  3: { bg: '#C9342B', fg: '#FFFFFF', border: '#DC2626' }, // red
  4: { bg: '#E05A2B', fg: '#FFFFFF', border: '#EA580C' }, // red-orange
  5: { bg: '#EC8226', fg: '#1D1B20', border: '#D97706' }, // orange
  6: { bg: '#EAB32B', fg: '#1D1B20', border: '#CA8A04' }, // amber-yellow
  7: { bg: '#C9C832', fg: '#1D1B20', border: '#A3A31C' }, // yellow-lime
  8: { bg: '#86BE3B', fg: '#1D1B20', border: '#65A30D' }, // light green
  9: { bg: '#45A049', fg: '#FFFFFF', border: '#2E7D32' }, // vibrant green
  10: { bg: '#15804B', fg: '#FFFFFF', border: '#0F6339' }, // rich emerald
};

export function getMoodColor(score: number): MoodColor {
  if (!Number.isFinite(score)) return MOOD_COLOR_SCALE[5];
  const clamped = Math.min(10, Math.max(1, Math.round(score)));
  return MOOD_COLOR_SCALE[clamped];
}

export function getProgressColor(ratio: number): MoodColor {
  if (!Number.isFinite(ratio) || ratio <= 0) return MOOD_COLOR_SCALE[1];
  if (ratio >= 0.95) return MOOD_COLOR_SCALE[10];
  const step = Math.min(10, Math.max(1, Math.round(1 + ratio * 9)));
  return MOOD_COLOR_SCALE[step];
}
