import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DEFAULT_GOAL_CONFIG } from '../../domain/goals';
import { AuthExpiredError, type GoogleDriveClient } from '../googleDriveClient';
import { IndexedDbAdapter } from '../IndexedDbAdapter';
import { SyncingStorageAdapter, type SyncState } from '../SyncingStorageAdapter';
import type { SyncPayload } from '../syncMerge';

function makeMockDrive(): {
  client: Pick<
    GoogleDriveClient,
    'readSyncData' | 'writeSyncData' | 'listPhotoIds' | 'uploadPhoto' | 'downloadPhoto' | 'deletePhoto' | 'clearCache'
  >;
  readSyncData: ReturnType<typeof vi.fn>;
  writeSyncData: ReturnType<typeof vi.fn>;
  listPhotoIds: ReturnType<typeof vi.fn>;
  uploadPhoto: ReturnType<typeof vi.fn>;
  downloadPhoto: ReturnType<typeof vi.fn>;
  deletePhoto: ReturnType<typeof vi.fn>;
} {
  const readSyncData = vi.fn();
  const writeSyncData = vi.fn();
  const listPhotoIds = vi.fn();
  const uploadPhoto = vi.fn();
  const downloadPhoto = vi.fn();
  const deletePhoto = vi.fn();
  const clearCache = vi.fn();
  return {
    client: { readSyncData, writeSyncData, listPhotoIds, uploadPhoto, downloadPhoto, deletePhoto, clearCache },
    readSyncData,
    writeSyncData,
    listPhotoIds,
    uploadPhoto,
    downloadPhoto,
    deletePhoto,
  };
}

describe('SyncingStorageAdapter', () => {
  let local: IndexedDbAdapter;
  let dbCounter = 0;

  beforeEach(() => {
    dbCounter += 1;
    local = new IndexedDbAdapter(`sync-adapter-test-${Date.now()}-${dbCounter}`);
  });

  it('writes locally immediately even when sync is disabled / offline', async () => {
    const drive = makeMockDrive();
    const adapter = new SyncingStorageAdapter(local, drive.client as unknown as GoogleDriveClient, {
      enabled: false,
      syncPhotos: true,
    });

    await adapter.saveMeal({
      id: 'm1',
      date: '2026-12-30',
      slot: 'lunch',
      label: 'Bowl',
      calories: 600,
      protein: 45,
      createdAt: '2026-12-30T12:00:00.000Z',
      updatedAt: '2026-12-30T12:00:00.000Z',
    });

    const meals = await adapter.getMealsByDate('2026-12-30');
    expect(meals).toHaveLength(1);
    expect(await adapter.syncNow()).toBe('skipped');
    expect(drive.readSyncData).not.toHaveBeenCalled();
  });

  it('skips photo uploads and downloads when syncPhotos is false', async () => {
    const drive = makeMockDrive();
    const photoId = await local.savePhoto(new Blob(['abc'], { type: 'image/webp' }));
    await local.saveMeal({
      id: 'm-photo',
      date: '2026-12-30',
      slot: 'dinner',
      label: 'Steak',
      photoId,
      calories: 700,
      protein: 55,
      createdAt: '2026-12-30T18:00:00.000Z',
      updatedAt: '2026-12-30T18:00:00.000Z',
    });

    drive.readSyncData.mockResolvedValueOnce(null);
    drive.writeSyncData.mockResolvedValueOnce(undefined);

    const adapter = new SyncingStorageAdapter(local, drive.client as unknown as GoogleDriveClient, {
      enabled: true,
      syncPhotos: false,
    });

    const outcome = await adapter.syncNow();
    expect(outcome).toBe('synced');
    expect(drive.writeSyncData).toHaveBeenCalledTimes(1);
    expect(drive.listPhotoIds).not.toHaveBeenCalled();
    expect(drive.uploadPhoto).not.toHaveBeenCalled();
    expect(drive.downloadPhoto).not.toHaveBeenCalled();
  });

  it('uploads only missing local photos and downloads only missing remote photos when syncPhotos is true', async () => {
    const drive = makeMockDrive();
    const localOnlyPhotoId = await local.savePhoto(new Blob(['local-img'], { type: 'image/jpeg' }));
    await local.saveMeal({
      id: 'm-local',
      date: '2026-12-30',
      slot: 'lunch',
      label: 'Local Photo Meal',
      photoId: localOnlyPhotoId,
      calories: 500,
      protein: 40,
      createdAt: '2026-12-30T12:00:00.000Z',
      updatedAt: '2026-12-30T12:00:00.000Z',
    });

    const remotePayload: SyncPayload = {
      version: 1,
      updatedAt: '2026-12-30T13:00:00.000Z',
      meals: [
        {
          id: 'm-remote',
          date: '2026-12-29',
          slot: 'dinner',
          label: 'Remote Photo Meal',
          photoId: 'remote-photo-1',
          calories: 650,
          protein: 50,
          createdAt: '2026-12-29T19:00:00.000Z',
          updatedAt: '2026-12-29T19:00:00.000Z',
        },
      ],
      dayRatings: [],
      goalConfig: DEFAULT_GOAL_CONFIG,
    };

    drive.readSyncData.mockResolvedValueOnce(remotePayload);
    drive.writeSyncData.mockResolvedValueOnce(undefined);
    drive.listPhotoIds.mockResolvedValueOnce(new Set(['remote-photo-1']));
    drive.uploadPhoto.mockResolvedValueOnce(undefined);
    drive.downloadPhoto.mockResolvedValueOnce(new Blob(['remote-bytes'], { type: 'image/webp' }));

    const adapter = new SyncingStorageAdapter(local, drive.client as unknown as GoogleDriveClient, {
      enabled: true,
      syncPhotos: true,
    });

    const outcome = await adapter.syncNow();
    expect(outcome).toBe('synced');
    expect(drive.uploadPhoto).toHaveBeenCalledTimes(1);
    expect(drive.uploadPhoto.mock.calls[0][0]).toBe(localOnlyPhotoId);
    expect(drive.downloadPhoto).toHaveBeenCalledTimes(1);
    expect(drive.downloadPhoto.mock.calls[0][0]).toBe('remote-photo-1');
    expect(await local.getPhoto('remote-photo-1')).not.toBeNull();
  });

  it('transitions cleanly to reconnect_needed on AuthExpiredError without throwing or losing local data', async () => {
    const drive = makeMockDrive();
    drive.readSyncData.mockRejectedValueOnce(new AuthExpiredError());

    const adapter = new SyncingStorageAdapter(local, drive.client as unknown as GoogleDriveClient, {
      enabled: true,
      syncPhotos: true,
    });

    const states: SyncState[] = [];
    adapter.subscribeSyncState((s) => states.push(s));

    await adapter.saveMeal({
      id: 'm-safe',
      date: '2026-12-30',
      slot: 'breakfast',
      label: 'Eggs',
      calories: 320,
      protein: 24,
      createdAt: '2026-12-30T08:00:00.000Z',
      updatedAt: '2026-12-30T08:00:00.000Z',
    });

    await expect(adapter.syncNow()).resolves.toBe('skipped');
    expect(states[states.length - 1]?.status).toBe('reconnect_needed');
    expect(await adapter.getMealsByDate('2026-12-30')).toHaveLength(1);
  });
});
