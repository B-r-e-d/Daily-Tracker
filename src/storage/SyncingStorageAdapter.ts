import type { BackupBundle, DayRating, GoalConfig, MealEntry } from '../domain/types';
import { AuthExpiredError, type GoogleDriveClient } from './googleDriveClient';
import type { IndexedDbAdapter } from './IndexedDbAdapter';
import type { StorageAdapter } from './StorageAdapter';
import { mergeSyncPayloads, type SyncPayload } from './syncMerge';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'reconnect_needed' | 'error';

export interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  errorMessage?: string;
}

export interface SyncConfig {
  enabled: boolean;
  syncPhotos: boolean;
}

export class SyncingStorageAdapter implements StorageAdapter {
  private local: IndexedDbAdapter;
  private drive: GoogleDriveClient;
  private config: SyncConfig;
  private state: SyncState = { status: 'idle', lastSyncedAt: null };
  private listeners = new Set<(state: SyncState) => void>();
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private syncInFlight: Promise<'restored' | 'empty' | 'synced' | 'skipped'> | null = null;

  constructor(
    local: IndexedDbAdapter,
    drive: GoogleDriveClient,
    initialConfig: SyncConfig = { enabled: false, syncPhotos: true },
    initialLastSyncedAt: string | null = null
  ) {
    this.local = local;
    this.drive = drive;
    this.config = { ...initialConfig };
    this.state = {
      status: initialConfig.enabled ? 'idle' : 'offline',
      lastSyncedAt: initialLastSyncedAt,
    };
  }

  getSyncState(): SyncState {
    return this.state;
  }

  subscribeSyncState(cb: (state: SyncState) => void): () => void {
    this.listeners.add(cb);
    cb(this.state);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit(next: Partial<SyncState>): void {
    this.state = { ...this.state, ...next };
    for (const cb of this.listeners) cb(this.state);
  }

  setConfig(opts: SyncConfig): void {
    this.config = { ...opts };
    if (!opts.enabled) {
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = null;
      }
      this.emit({ status: 'offline', errorMessage: undefined });
    } else if (this.state.status === 'offline') {
      this.emit({ status: 'idle', errorMessage: undefined });
    }
  }

  private scheduleSync(): void {
    if (!this.config.enabled) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.emit({ status: 'offline' });
      return;
    }
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      void this.syncNow();
    }, 3000);
  }

  async checkRemoteHasData(): Promise<boolean> {
    const remote = await this.drive.readSyncData();
    return Boolean(
      remote &&
        (remote.meals.length > 0 ||
          remote.dayRatings.length > 0 ||
          remote.goalConfig?.updatedAt !== new Date(0).toISOString())
    );
  }

  async syncNow(): Promise<'restored' | 'empty' | 'synced' | 'skipped'> {
    if (!this.config.enabled) {
      return 'skipped';
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.emit({ status: 'offline', errorMessage: undefined });
      return 'skipped';
    }
    if (this.syncInFlight) return this.syncInFlight;

    this.syncInFlight = this.runSyncInternal().finally(() => {
      this.syncInFlight = null;
    });
    return this.syncInFlight;
  }

  private async runSyncInternal(): Promise<'restored' | 'empty' | 'synced' | 'skipped'> {
    this.emit({ status: 'syncing', errorMessage: undefined });
    try {
      const localPayload = await this.local.exportRawForSync();
      const remotePayload = await this.drive.readSyncData();

      const localHasData =
        localPayload.meals.length > 0 ||
        localPayload.dayRatings.length > 0 ||
        localPayload.goalConfig.updatedAt !== new Date(0).toISOString();

      let finalPayload: SyncPayload;
      let outcome: 'restored' | 'empty' | 'synced';

      if (!remotePayload) {
        if (!localHasData) {
          const now = new Date().toISOString();
          this.emit({ status: 'synced', lastSyncedAt: now, errorMessage: undefined });
          return 'empty';
        }
        await this.drive.writeSyncData(localPayload);
        finalPayload = localPayload;
        outcome = 'synced';
      } else {
        const { merged, needsUpload, needsLocalUpdate } = mergeSyncPayloads(
          localPayload,
          remotePayload
        );
        if (needsLocalUpdate) {
          await this.local.applyMergedPayload(merged);
        }
        if (needsUpload) {
          await this.drive.writeSyncData(merged);
        }
        finalPayload = merged;
        outcome = !localHasData && needsLocalUpdate ? 'restored' : 'synced';
      }

      if (this.config.syncPhotos) {
        await this.syncPhotosIncremental(finalPayload);
      }

      const now = new Date().toISOString();
      this.emit({ status: 'synced', lastSyncedAt: now, errorMessage: undefined });
      return outcome;
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        this.emit({ status: 'reconnect_needed', errorMessage: err.message });
        return 'skipped';
      }
      const message = err instanceof Error ? err.message : 'Sync failed';
      const isNetwork =
        (typeof navigator !== 'undefined' && navigator.onLine === false) ||
        /failed to fetch|network/i.test(message);
      this.emit({
        status: isNetwork ? 'offline' : 'error',
        errorMessage: isNetwork ? undefined : message,
      });
      return 'skipped';
    }
  }

  private async syncPhotosIncremental(payload: SyncPayload): Promise<void> {
    const activePhotoIds = new Set<string>();
    const deletedPhotoIds = new Set<string>();

    for (const meal of payload.meals) {
      if (!meal.photoId) continue;
      if (meal.deletedAt) deletedPhotoIds.add(meal.photoId);
      else activePhotoIds.add(meal.photoId);
    }

    const [localIds, remoteIds] = await Promise.all([
      this.local.listLocalPhotoIds(),
      this.drive.listPhotoIds(),
    ]);

    // Upload local photos referenced by active meals that aren't on Drive yet
    for (const pid of activePhotoIds) {
      if (localIds.has(pid) && !remoteIds.has(pid)) {
        const blob = await this.local.getPhoto(pid);
        if (blob) await this.drive.uploadPhoto(pid, blob);
      }
    }

    // Download remote photos referenced by active meals that aren't local yet
    for (const pid of activePhotoIds) {
      if (remoteIds.has(pid) && !localIds.has(pid)) {
        const blob = await this.drive.downloadPhoto(pid);
        if (blob) await this.local.putPhotoWithId(pid, blob);
      }
    }

    // Delete remote photos only when owning meal is soft-deleted and not referenced by any active meal
    for (const pid of deletedPhotoIds) {
      if (!activePhotoIds.has(pid) && remoteIds.has(pid)) {
        await this.drive.deletePhoto(pid);
      }
    }
  }

  // --- StorageAdapter delegation (local IndexedDB is always instant source of truth) ---

  getMealsByDate(date: string): Promise<MealEntry[]> {
    return this.local.getMealsByDate(date);
  }

  getMealsInRange(start: string, end: string): Promise<MealEntry[]> {
    return this.local.getMealsInRange(start, end);
  }

  async saveMeal(meal: MealEntry): Promise<MealEntry> {
    const saved = await this.local.saveMeal(meal);
    this.scheduleSync();
    return saved;
  }

  async deleteMeal(id: string): Promise<void> {
    await this.local.deleteMeal(id);
    this.scheduleSync();
  }

  getDayRating(date: string): Promise<DayRating | null> {
    return this.local.getDayRating(date);
  }

  getDayRatingsInRange(start: string, end: string): Promise<DayRating[]> {
    return this.local.getDayRatingsInRange(start, end);
  }

  async saveDayRating(rating: DayRating): Promise<DayRating> {
    const saved = await this.local.saveDayRating(rating);
    this.scheduleSync();
    return saved;
  }

  getGoalConfig(): Promise<GoalConfig> {
    return this.local.getGoalConfig();
  }

  async saveGoalConfig(config: GoalConfig): Promise<GoalConfig> {
    const saved = await this.local.saveGoalConfig(config);
    this.scheduleSync();
    return saved;
  }

  async savePhoto(blob: Blob): Promise<string> {
    const id = await this.local.savePhoto(blob);
    this.scheduleSync();
    return id;
  }

  getPhoto(photoId: string): Promise<Blob | null> {
    return this.local.getPhoto(photoId);
  }

  async deletePhoto(photoId: string): Promise<void> {
    await this.local.deletePhoto(photoId);
    this.scheduleSync();
  }

  exportAll(includePhotos: boolean): Promise<BackupBundle> {
    return this.local.exportAll(includePhotos);
  }

  async importAll(bundle: BackupBundle, mode: 'replace' | 'merge'): Promise<void> {
    await this.local.importAll(bundle, mode);
    this.scheduleSync();
  }

  async clearAll(): Promise<void> {
    await this.local.clearAll();
  }
}
