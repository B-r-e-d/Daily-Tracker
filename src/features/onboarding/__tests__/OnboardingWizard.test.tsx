import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { OnboardingWizard } from '../OnboardingWizard';
import { StorageProvider, type SyncController } from '../../../storage/StorageContext';
import type { StorageAdapter } from '../../../storage/StorageAdapter';
import { DEFAULT_GOAL_CONFIG } from '../../../domain/goals';
import type { BackupBundle, GoalConfig } from '../../../domain/types';

function createMockAdapter(): StorageAdapter {
  let goalConfig: GoalConfig = { ...DEFAULT_GOAL_CONFIG };
  return {
    getMealsByDate: vi.fn().mockResolvedValue([]),
    getMealsInRange: vi.fn().mockResolvedValue([]),
    saveMeal: vi.fn().mockResolvedValue(undefined),
    deleteMeal: vi.fn().mockResolvedValue(undefined),
    getDayRating: vi.fn().mockResolvedValue(null),
    getDayRatingsInRange: vi.fn().mockResolvedValue([]),
    saveDayRating: vi.fn().mockResolvedValue(undefined),
    getGoalConfig: vi.fn().mockImplementation(async () => goalConfig),
    saveGoalConfig: vi.fn().mockImplementation(async (cfg: GoalConfig) => {
      goalConfig = cfg;
    }),
    savePhoto: vi.fn().mockResolvedValue('p1'),
    getPhoto: vi.fn().mockResolvedValue(null),
    deletePhoto: vi.fn().mockResolvedValue(undefined),
    exportAll: vi.fn().mockResolvedValue({
      version: 1,
      exportedAt: '',
      includePhotos: false,
      meals: [],
      dayRatings: [],
      goalConfig,
    }),
    importAll: vi.fn().mockResolvedValue(undefined),
    clearAll: vi.fn().mockResolvedValue(undefined),
  };
}

function createMockSyncController(overrides?: Partial<SyncController>): SyncController {
  return {
    syncState: { status: 'offline', lastSyncedAt: null },
    setupPrefs: {
      setupComplete: false,
      storageMode: 'offline',
      syncPhotos: true,
      lastSyncedAt: null,
    },
    isDriveConfigured: true,
    connectDrive: vi.fn().mockResolvedValue('empty'),
    disconnectDrive: vi.fn().mockResolvedValue(undefined),
    syncNow: vi.fn().mockResolvedValue('synced'),
    setSyncPhotos: vi.fn(),
    updateSetupPrefs: vi.fn(),
    resetSetup: vi.fn(),
    ...overrides,
  };
}

describe('OnboardingWizard', () => {
  it('Offline -> Import valid JSON backup completes setup and skips Goal Setup', async () => {
    const adapter = createMockAdapter();
    const syncController = createMockSyncController();
    const onComplete = vi.fn();

    render(
      <StorageProvider adapter={adapter} syncController={syncController}>
        <OnboardingWizard onComplete={onComplete} />
      </StorageProvider>
    );

    const bundle: BackupBundle = {
      version: 1,
      exportedAt: '2026-12-30T00:00:00.000Z',
      includePhotos: false,
      meals: [],
      dayRatings: [],
      goalConfig: DEFAULT_GOAL_CONFIG,
    };

    const file = new File([JSON.stringify(bundle)], 'backup.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', {
      value: () => Promise.resolve(JSON.stringify(bundle)),
    });

    const input = screen.getByLabelText(/Import backup file/i);
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(adapter.importAll).toHaveBeenCalledWith(bundle, 'replace');
      expect(syncController.updateSetupPrefs).toHaveBeenCalledWith(
        expect.objectContaining({ setupComplete: true, storageMode: 'offline' })
      );
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    expect(screen.queryByText(/Set your daily goals/i)).not.toBeInTheDocument();
  });

  it('Offline -> Start from scratch opens Goal Setup and saves GoalConfig without calculator', async () => {
    const adapter = createMockAdapter();
    const syncController = createMockSyncController();
    const onComplete = vi.fn();

    render(
      <StorageProvider adapter={adapter} syncController={syncController}>
        <OnboardingWizard onComplete={onComplete} />
      </StorageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Start from scratch/i }));

    expect(screen.getByText(/Set your daily goals/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Bulk' }));
    fireEvent.change(screen.getByRole('slider', { name: /Daily Calories/i }), { target: { value: '2600' } });
    fireEvent.change(screen.getByRole('slider', { name: /Daily Protein/i }), { target: { value: '165' } });

    fireEvent.click(screen.getByRole('button', { name: /Start tracking/i }));

    await waitFor(() => {
      expect(adapter.saveGoalConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          defaultCalorieGoal: { targetCalories: 2600, mode: 'bulk' },
          defaultProteinGoal: { targetProtein: 165 },
        })
      );
      expect(syncController.updateSetupPrefs).toHaveBeenCalledWith(
        expect.objectContaining({ setupComplete: true, storageMode: 'offline' })
      );
      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });

  it('Google Drive -> existing remote data restores and skips Goal Setup', async () => {
    const adapter = createMockAdapter();
    const syncController = createMockSyncController({
      connectDrive: vi.fn().mockResolvedValue('restored'),
    });
    const onComplete = vi.fn();

    render(
      <StorageProvider adapter={adapter} syncController={syncController}>
        <OnboardingWizard onComplete={onComplete} />
      </StorageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Connect with Google Drive/i }));

    await waitFor(() => {
      expect(syncController.connectDrive).toHaveBeenCalledWith({ syncPhotos: true });
      expect(syncController.updateSetupPrefs).toHaveBeenCalledWith(
        expect.objectContaining({ setupComplete: true, storageMode: 'drive', syncPhotos: true })
      );
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    expect(screen.queryByText(/Set your daily goals/i)).not.toBeInTheDocument();
  });

  it('Google Drive -> empty remote goes to Goal Setup and preserves syncPhotos toggle', async () => {
    const adapter = createMockAdapter();
    const syncController = createMockSyncController({
      connectDrive: vi.fn().mockResolvedValue('empty'),
      syncNow: vi.fn().mockResolvedValue('synced'),
    });
    const onComplete = vi.fn();

    render(
      <StorageProvider adapter={adapter} syncController={syncController}>
        <OnboardingWizard onComplete={onComplete} />
      </StorageProvider>
    );

    const photoToggle = screen.getByLabelText(/Sync meal photos too/i);
    fireEvent.click(photoToggle);

    fireEvent.click(screen.getByRole('button', { name: /Connect with Google Drive/i }));

    await waitFor(() => {
      expect(syncController.connectDrive).toHaveBeenCalledWith({ syncPhotos: false });
      expect(screen.getByText(/Set your daily goals/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Start tracking/i }));

    await waitFor(() => {
      expect(adapter.saveGoalConfig).toHaveBeenCalledTimes(1);
      expect(syncController.updateSetupPrefs).toHaveBeenCalledWith(
        expect.objectContaining({ setupComplete: true, storageMode: 'drive', syncPhotos: false })
      );
      expect(syncController.syncNow).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });
});
