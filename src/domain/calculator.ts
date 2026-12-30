import type { GoalMode } from './types';

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type PaceLevel = 'gentle' | 'standard' | 'aggressive';

export interface CalculatorInput {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: Sex;
  activity: ActivityLevel;
  mode: GoalMode;
  pace: PaceLevel;
}

export interface CalculatorResult {
  bmr: number;
  maintenanceCalories: number;
  targetCalories: number;
  suggestedProtein: number;
}

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const CUT_OFFSETS: Record<PaceLevel, number> = {
  gentle: 250,
  standard: 500,
  aggressive: 750,
};

export const BULK_OFFSETS: Record<PaceLevel, number> = {
  gentle: 250,
  standard: 400,
  aggressive: 600,
};

export function ftInToCm(feet: number, inches: number): number {
  const totalInches = Math.max(0, feet) * 12 + Math.max(0, inches);
  return Math.round(totalInches * 2.54 * 10) / 10;
}

export function lbToKg(lb: number): number {
  return Math.round(Math.max(0, lb) * 0.45359237 * 100) / 100;
}

export function calculateTargets(input: CalculatorInput): CalculatorResult {
  const weightKg = Math.max(20, input.weightKg);
  const heightCm = Math.max(100, input.heightCm);
  const age = Math.max(13, Math.min(120, input.age));

  const rawBmr =
    10 * weightKg +
    6.25 * heightCm -
    5 * age +
    (input.sex === 'male' ? 5 : -161);

  const bmr = Math.round(rawBmr);
  const multiplier = ACTIVITY_MULTIPLIERS[input.activity];
  const maintenanceCalories = Math.round((rawBmr * multiplier) / 10) * 10;

  const targetCalories =
    input.mode === 'cut'
      ? Math.max(1200, Math.round((maintenanceCalories - CUT_OFFSETS[input.pace]) / 10) * 10)
      : Math.round((maintenanceCalories + BULK_OFFSETS[input.pace]) / 10) * 10;

  const suggestedProtein = Math.round(weightKg * 1.8);

  return {
    bmr,
    maintenanceCalories,
    targetCalories,
    suggestedProtein,
  };
}
