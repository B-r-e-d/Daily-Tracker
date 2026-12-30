import type { BackupBundle, DayRating, GoalConfig, MealEntry } from '../domain/types';

export interface StorageAdapter {
  // Meals
  getMealsByDate(date: string): Promise<MealEntry[]>;
  getMealsInRange(start: string, end: string): Promise<MealEntry[]>;
  saveMeal(meal: MealEntry): Promise<MealEntry>;
  deleteMeal(id: string): Promise<void>;

  // Daily ratings
  getDayRating(date: string): Promise<DayRating | null>;
  getDayRatingsInRange(start: string, end: string): Promise<DayRating[]>;
  saveDayRating(rating: DayRating): Promise<DayRating>;

  // Goals (global default + date-range overrides)
  getGoalConfig(): Promise<GoalConfig>;
  saveGoalConfig(config: GoalConfig): Promise<GoalConfig>;

  // Photos (stored separately as blobs to keep JSON fast)
  savePhoto(blob: Blob): Promise<string>;
  getPhoto(photoId: string): Promise<Blob | null>;
  deletePhoto(photoId: string): Promise<void>;

  // Backup & Maintenance
  exportAll(includePhotos: boolean): Promise<BackupBundle>;
  importAll(bundle: BackupBundle, mode: 'replace' | 'merge'): Promise<void>;
  clearAll(): Promise<void>;
}
