import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { DEFAULT_GOAL_CONFIG } from '../../../domain/goals';
import type { BackupBundle } from '../../../domain/types';
import { StorageProvider } from '../../../storage/StorageContext';
import type { StorageAdapter } from '../../../storage/StorageAdapter';
import { BackupSection } from '../BackupSection';

vi.mock('@capacitor/filesystem', () => ({
  Directory: { Documents: 'DOCUMENTS', Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: {
    writeFile: vi.fn(),
  },
}));

vi.mock('@capacitor/share', () => ({
  Share: {
    share: vi.fn(),
  },
}));

function makeAdapter(): StorageAdapter {
  const sampleBundle: BackupBundle = {
    version: 1,
    exportedAt: '2026-12-30T12:00:00.000Z',
    includePhotos: true,
    meals: [],
    dayRatings: [],
    goalConfig: DEFAULT_GOAL_CONFIG,
    photos: [],
  };

  return {
    getMealsByDate: vi.fn(async () => []),
    getMealsInRange: vi.fn(async () => []),
    saveMeal: vi.fn(async (m) => m),
    deleteMeal: vi.fn(async () => {}),
    getDayRating: vi.fn(async () => null),
    getDayRatingsInRange: vi.fn(async () => []),
    saveDayRating: vi.fn(async (r) => r),
    getGoalConfig: vi.fn(async () => DEFAULT_GOAL_CONFIG),
    saveGoalConfig: vi.fn(async (c) => c),
    savePhoto: vi.fn(async () => 'p1'),
    getPhoto: vi.fn(async () => null),
    deletePhoto: vi.fn(async () => {}),
    exportAll: vi.fn(async () => sampleBundle),
    importAll: vi.fn(async () => {}),
    clearAll: vi.fn(async () => {}),
  };
}

describe('BackupSection native Android & web export', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(Filesystem.writeFile).mockReset();
    vi.mocked(Share.share).mockReset();
  });

  it('writes to Documents/DailyTracker and triggers Share sheet on native Android', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.mocked(Filesystem.writeFile).mockResolvedValueOnce({
      uri: 'file:///storage/emulated/0/Documents/DailyTracker/daily-tracker-backup.json',
    });
    vi.mocked(Share.share).mockResolvedValueOnce({ activityType: undefined });

    render(
      <StorageProvider adapter={makeAdapter()}>
        <BackupSection onDataChanged={() => {}} />
      </StorageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Export Backup/i }));

    await waitFor(() => {
      expect(Filesystem.writeFile).toHaveBeenCalledWith(
        expect.objectContaining({
          directory: Directory.Documents,
          recursive: true,
        })
      );
      expect(screen.getByText(/Documents\/DailyTracker\/daily-tracker-backup-/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Share \/ Save to…/i })).toBeInTheDocument();
      expect(Share.share).toHaveBeenCalledTimes(1);
    });
  });

  it('falls back cleanly to Cache when Documents write is rejected by scoped storage', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.mocked(Filesystem.writeFile)
      .mockRejectedValueOnce(new Error('Permission denied'))
      .mockResolvedValueOnce({
        uri: 'file:///data/user/0/com.dailytracker.app/cache/daily-tracker-backup.json',
      });
    vi.mocked(Share.share).mockResolvedValueOnce({ activityType: undefined });

    render(
      <StorageProvider adapter={makeAdapter()}>
        <BackupSection onDataChanged={() => {}} />
      </StorageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Export Backup/i }));

    await waitFor(() => {
      expect(Filesystem.writeFile).toHaveBeenCalledTimes(2);
      expect(Filesystem.writeFile).toHaveBeenLastCalledWith(
        expect.objectContaining({ directory: Directory.Cache })
      );
      expect(screen.getByText(/Cache\/daily-tracker-backup-/i)).toBeInTheDocument();
    });
  });

  it('shows a clear inline error alert when native export fails completely', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.mocked(Filesystem.writeFile).mockRejectedValue(new Error('Disk full'));

    render(
      <StorageProvider adapter={makeAdapter()}>
        <BackupSection onDataChanged={() => {}} />
      </StorageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Export Backup/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Export failed: Disk full/i);
    });
  });
});
