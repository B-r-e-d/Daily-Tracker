export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'extra';

export type GoalMode = 'bulk' | 'cut';

export type GradeStatus = 'green' | 'amber' | 'red';

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  slot: MealSlot;
  label: string;
  photoId?: string;
  calories: number; // kcal
  protein: number; // grams (mandatory)
  createdAt: string; // ISO
  updatedAt: string; // ISO
  deletedAt?: string; // ISO tombstone for cloud sync
}

export interface DayRating {
  date: string; // YYYY-MM-DD (primary key)
  score?: number; // integer 1..10 when rated; undefined for weigh-in/steps-only days
  weightKg?: number; // optional daily weigh-in in canonical kg
  steps?: number; // optional daily total step count; undefined means unlogged
  note: string;
  updatedAt: string; // ISO
  deletedAt?: string; // ISO tombstone
}

export interface CalorieGoal {
  targetCalories: number;
  mode: GoalMode;
}

export interface CalorieSplit {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  targetCalories: number;
  mode: GoalMode;
  label?: string;
  updatedAt?: string;
}

export interface ProteinSplit {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  targetProtein: number;
  label?: string;
  updatedAt?: string;
}

export interface StepSplit {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  targetSteps: number;
  label?: string;
  updatedAt?: string;
}

export interface GoalConfig {
  defaultCalorieGoal: CalorieGoal;
  calorieSplits: CalorieSplit[];
  defaultProteinGoal: { targetProtein: number };
  proteinSplits: ProteinSplit[];
  defaultStepGoal?: { targetSteps: number };
  stepSplits?: StepSplit[];
  tolerancePct: number; // default 10
  updatedAt: string;
}

export interface BackupPhoto {
  id: string;
  mimeType: string;
  dataBase64: string;
}

export interface BackupBundle {
  version: 1;
  exportedAt: string;
  includePhotos: boolean;
  meals: MealEntry[];
  dayRatings: DayRating[];
  goalConfig: GoalConfig;
  photos?: BackupPhoto[];
}

export interface GradeResult {
  status: GradeStatus;
  intensity: number; // 0.35..1.0
  delta: number;
}
