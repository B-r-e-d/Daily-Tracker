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
