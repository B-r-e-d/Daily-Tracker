import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { DEFAULT_GOAL_CONFIG } from '../domain/goals';
import type { BackupBundle, BackupPhoto, DayRating, GoalConfig, MealEntry } from '../domain/types';
import type { StorageAdapter } from './StorageAdapter';
import type { SyncPayload } from './syncMerge';

interface PhotoRecord {
  id: string;
  data: ArrayBuffer;
  mimeType: string;
  createdAt: string;
}

interface DailyTrackerDB extends DBSchema {
  meals: {
    key: string;
    value: MealEntry;
    indexes: { 'by-date': string };
  };
  dayRatings: {
    key: string;
    value: DayRating;
  };
  config: {
    key: string;
    value: GoalConfig;
  };
  photos: {
    key: string;
    value: PhotoRecord;
  };
}

const GOAL_CONFIG_KEY = 'goalConfig';

async function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
    reader.readAsArrayBuffer(blob);
  });
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export class IndexedDbAdapter implements StorageAdapter {
  private dbName: string;
  private dbPromise: Promise<IDBPDatabase<DailyTrackerDB>> | null = null;

  constructor(dbName = 'daily-tracker-db') {
    this.dbName = dbName;
  }

  private getDb(): Promise<IDBPDatabase<DailyTrackerDB>> {
    if (!this.dbPromise) {
      this.dbPromise = openDB<DailyTrackerDB>(this.dbName, 1, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('meals')) {
            const mealStore = db.createObjectStore('meals', { keyPath: 'id' });
            mealStore.createIndex('by-date', 'date');
          }
          if (!db.objectStoreNames.contains('dayRatings')) {
            db.createObjectStore('dayRatings', { keyPath: 'date' });
          }
          if (!db.objectStoreNames.contains('config')) {
            db.createObjectStore('config');
          }
          if (!db.objectStoreNames.contains('photos')) {
            db.createObjectStore('photos', { keyPath: 'id' });
          }
        },
      });
    }
    return this.dbPromise;
  }

  async getMealsByDate(date: string): Promise<MealEntry[]> {
    const db = await this.getDb();
    const all = await db.getAllFromIndex('meals', 'by-date', date);
    return all
      .filter((m) => !m.deletedAt)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async getMealsInRange(start: string, end: string): Promise<MealEntry[]> {
    const db = await this.getDb();
    const range = IDBKeyRange.bound(start, end);
    const all = await db.getAllFromIndex('meals', 'by-date', range);
    return all
      .filter((m) => !m.deletedAt)
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  }

  async saveMeal(meal: MealEntry): Promise<MealEntry> {
    const db = await this.getDb();
    const now = new Date().toISOString();
    const record: MealEntry = {
      ...meal,
      id: meal.id || generateId('meal'),
      createdAt: meal.createdAt || now,
      updatedAt: now,
    };
    await db.put('meals', record);
    return record;
  }

  async deleteMeal(id: string): Promise<void> {
    const db = await this.getDb();
    const existing = await db.get('meals', id);
    if (!existing) return;
    const now = new Date().toISOString();
    const photoId = existing.photoId;
    await db.put('meals', {
      ...existing,
      deletedAt: now,
      updatedAt: now,
    });
    if (photoId) {
      const allMeals = await db.getAll('meals');
      const stillReferenced = allMeals.some((m) => !m.deletedAt && m.photoId === photoId);
      if (!stillReferenced) {
        await db.delete('photos', photoId);
      }
    }
  }

  async getDayRating(date: string): Promise<DayRating | null> {
    const db = await this.getDb();
    const found = await db.get('dayRatings', date);
    if (!found || found.deletedAt) return null;
    return found;
  }

  async getDayRatingsInRange(start: string, end: string): Promise<DayRating[]> {
    const db = await this.getDb();
    const range = IDBKeyRange.bound(start, end);
    const all = await db.getAll('dayRatings', range);
    return all.filter((r) => !r.deletedAt).sort((a, b) => a.date.localeCompare(b.date));
  }

  async saveDayRating(rating: DayRating): Promise<DayRating> {
    const db = await this.getDb();
    const record: DayRating = {
      ...rating,
      updatedAt: new Date().toISOString(),
      deletedAt: undefined,
    };
    await db.put('dayRatings', record);
    return record;
  }

  async getGoalConfig(): Promise<GoalConfig> {
    const db = await this.getDb();
    const stored = await db.get('config', GOAL_CONFIG_KEY);
    return stored ?? { ...DEFAULT_GOAL_CONFIG };
  }

  async saveGoalConfig(config: GoalConfig): Promise<GoalConfig> {
    const db = await this.getDb();
    const record: GoalConfig = {
      ...config,
      updatedAt: new Date().toISOString(),
    };
    await db.put('config', record, GOAL_CONFIG_KEY);
    return record;
  }

  async savePhoto(blob: Blob): Promise<string> {
    const id = generateId('photo');
    await this.putPhotoWithId(id, blob);
    return id;
  }

  async putPhotoWithId(id: string, blob: Blob): Promise<void> {
    const db = await this.getDb();
    const data = await blobToArrayBuffer(blob);
    await db.put('photos', {
      id,
      data,
      mimeType: blob.type || 'image/jpeg',
      createdAt: new Date().toISOString(),
    });
  }

  async getPhoto(photoId: string): Promise<Blob | null> {
    const db = await this.getDb();
    const rec = await db.get('photos', photoId);
    if (!rec) return null;
    return new Blob([rec.data], { type: rec.mimeType || 'image/jpeg' });
  }

  async deletePhoto(photoId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('photos', photoId);
  }

  async listLocalPhotoIds(): Promise<Set<string>> {
    const db = await this.getDb();
    const keys = await db.getAllKeys('photos');
    return new Set(keys);
  }

  /** Export full local dataset INCLUDING tombstones for cross-device Drive sync */
  async exportRawForSync(): Promise<SyncPayload> {
    const db = await this.getDb();
    const meals = await db.getAll('meals');
    const dayRatings = await db.getAll('dayRatings');
    const goalConfig = await this.getGoalConfig();
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      meals,
      dayRatings,
      goalConfig,
    };
  }

  /** Apply merged sync payload (including tombstones) atomically into IndexedDB */
  async applyMergedPayload(payload: SyncPayload): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(['meals', 'dayRatings', 'config'], 'readwrite');
    for (const meal of payload.meals) {
      await tx.objectStore('meals').put(meal);
    }
    for (const rating of payload.dayRatings) {
      await tx.objectStore('dayRatings').put(rating);
    }
    if (payload.goalConfig) {
      await tx.objectStore('config').put(payload.goalConfig, GOAL_CONFIG_KEY);
    }
    await tx.done;
  }

  async exportAll(includePhotos: boolean): Promise<BackupBundle> {
    const db = await this.getDb();
    const meals = (await db.getAll('meals')).filter((m) => !m.deletedAt);
    const dayRatings = (await db.getAll('dayRatings')).filter((r) => !r.deletedAt);
    const goalConfig = await this.getGoalConfig();

    let photos: BackupPhoto[] | undefined;
    if (includePhotos) {
      const photoRecords = await db.getAll('photos');
      photos = photoRecords.map((p) => ({
        id: p.id,
        mimeType: p.mimeType || 'image/jpeg',
        dataBase64: arrayBufferToBase64(p.data),
      }));
    }

    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      includePhotos,
      meals,
      dayRatings,
      goalConfig,
      ...(includePhotos ? { photos } : {}),
    };
  }

  async importAll(bundle: BackupBundle, mode: 'replace' | 'merge'): Promise<void> {
    const db = await this.getDb();
    if (mode === 'replace') {
      await this.clearAll();
    }

    const tx = db.transaction(['meals', 'dayRatings', 'config', 'photos'], 'readwrite');

    for (const meal of bundle.meals ?? []) {
      if (mode === 'merge') {
        const existing = await tx.objectStore('meals').get(meal.id);
        if (existing && existing.updatedAt > meal.updatedAt) continue;
      }
      await tx.objectStore('meals').put(meal);
    }

    for (const rating of bundle.dayRatings ?? []) {
      if (mode === 'merge') {
        const existing = await tx.objectStore('dayRatings').get(rating.date);
        if (existing && existing.updatedAt > rating.updatedAt) continue;
      }
      await tx.objectStore('dayRatings').put(rating);
    }

    if (bundle.goalConfig) {
      const existingConfig = await tx.objectStore('config').get(GOAL_CONFIG_KEY);
      if (mode === 'replace' || !existingConfig || bundle.goalConfig.updatedAt >= existingConfig.updatedAt) {
        await tx.objectStore('config').put(bundle.goalConfig, GOAL_CONFIG_KEY);
      }
    }

    if (bundle.photos && bundle.photos.length > 0) {
      for (const p of bundle.photos) {
        await tx.objectStore('photos').put({
          id: p.id,
          data: base64ToArrayBuffer(p.dataBase64),
          mimeType: p.mimeType || 'image/jpeg',
          createdAt: new Date().toISOString(),
        });
      }
    }

    await tx.done;
  }

  async clearAll(): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(['meals', 'dayRatings', 'config', 'photos'], 'readwrite');
    await Promise.all([
      tx.objectStore('meals').clear(),
      tx.objectStore('dayRatings').clear(),
      tx.objectStore('config').clear(),
      tx.objectStore('photos').clear(),
    ]);
    await tx.done;
  }
}
