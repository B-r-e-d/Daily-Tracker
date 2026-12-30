import type { DayRating, GoalConfig, MealEntry } from '../domain/types';

export interface SyncPayload {
  version: 1;
  updatedAt: string;
  meals: MealEntry[];
  dayRatings: DayRating[];
  goalConfig: GoalConfig;
}

export interface MergeResult {
  merged: SyncPayload;
  needsUpload: boolean;
  needsLocalUpdate: boolean;
}

function mergeRecordMaps<T extends { updatedAt: string; deletedAt?: string }>(
  localItems: T[],
  remoteItems: T[],
  keyOf: (item: T) => string
): { items: T[]; localChanged: boolean; remoteChanged: boolean } {
  const localMap = new Map<string, T>();
  for (const item of localItems) localMap.set(keyOf(item), item);

  const remoteMap = new Map<string, T>();
  for (const item of remoteItems) remoteMap.set(keyOf(item), item);

  const allKeys = new Set<string>([...localMap.keys(), ...remoteMap.keys()]);
  const mergedItems: T[] = [];
  let localChanged = false;
  let remoteChanged = false;

  for (const key of allKeys) {
    const l = localMap.get(key);
    const r = remoteMap.get(key);

    if (l && !r) {
      mergedItems.push(l);
      remoteChanged = true;
    } else if (!l && r) {
      mergedItems.push(r);
      localChanged = true;
    } else if (l && r) {
      if (l.updatedAt > r.updatedAt) {
        mergedItems.push(l);
        remoteChanged = true;
      } else if (r.updatedAt > l.updatedAt) {
        mergedItems.push(r);
        localChanged = true;
      } else {
        // Equal updatedAt: prefer tombstone if only one side has deletedAt
        if (l.deletedAt && !r.deletedAt) {
          mergedItems.push(l);
          remoteChanged = true;
        } else if (r.deletedAt && !l.deletedAt) {
          mergedItems.push(r);
          localChanged = true;
        } else {
          mergedItems.push(l);
        }
      }
    }
  }

  return { items: mergedItems, localChanged, remoteChanged };
}

export function mergeSyncPayloads(local: SyncPayload, remote: SyncPayload): MergeResult {
  const mealMerge = mergeRecordMaps(local.meals, remote.meals, (m) => m.id);
  const ratingMerge = mergeRecordMaps(local.dayRatings, remote.dayRatings, (r) => r.date);

  let goalConfig = local.goalConfig;
  let goalLocalChanged = false;
  let goalRemoteChanged = false;

  if (remote.goalConfig.updatedAt > local.goalConfig.updatedAt) {
    goalConfig = remote.goalConfig;
    goalLocalChanged = true;
  } else if (local.goalConfig.updatedAt > remote.goalConfig.updatedAt) {
    goalConfig = local.goalConfig;
    goalRemoteChanged = true;
  }

  const needsLocalUpdate = mealMerge.localChanged || ratingMerge.localChanged || goalLocalChanged;
  const needsUpload = mealMerge.remoteChanged || ratingMerge.remoteChanged || goalRemoteChanged;

  const latestTs =
    local.updatedAt > remote.updatedAt ? local.updatedAt : remote.updatedAt;

  return {
    merged: {
      version: 1,
      updatedAt: needsUpload || needsLocalUpdate ? new Date().toISOString() : latestTs,
      meals: mealMerge.items,
      dayRatings: ratingMerge.items,
      goalConfig,
    },
    needsUpload,
    needsLocalUpdate,
  };
}
