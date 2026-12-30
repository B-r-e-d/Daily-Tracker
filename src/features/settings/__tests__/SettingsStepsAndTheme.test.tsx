import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DEFAULT_GOAL_CONFIG } from '../../../domain/goals';
import type { GoalConfig } from '../../../domain/types';
import { StorageProvider } from '../../../storage/StorageContext';
import type { StorageAdapter } from '../../../storage/StorageAdapter';
import { applyThemePreferences, type ThemePreferences } from '../../../theme/m3Theme';
import { SettingsTab } from '../SettingsTab';

function makeSettingsStorage(initialConfig: GoalConfig): StorageAdapter {
  let cfg = initialConfig;
  return {
    getMealsByDate: vi.fn(async () => []),
    getMealsInRange: vi.fn(async () => []),
    saveMeal: vi.fn(async (m) => m),
    deleteMeal: vi.fn(async () => {}),
    getDayRating: vi.fn(async () => null),
    getDayRatingsInRange: vi.fn(async () => []),
    saveDayRating: vi.fn(async (r) => r),
    getGoalConfig: vi.fn(async () => cfg),
    saveGoalConfig: vi.fn(async (next) => {
      cfg = next;
      return next;
    }),
    savePhoto: vi.fn(async () => 'p1'),
    getPhoto: vi.fn(async () => null),
    deletePhoto: vi.fn(async () => {}),
    exportAll: vi.fn(),
    importAll: vi.fn(),
    clearAll: vi.fn(),
  };
}

describe('Task 5: Settings Step Goals, Health Connect & AMOLED Material You', () => {
  it('defaults Daily Step Goal to 10000 for legacy GoalConfig and persists step goal updates', async () => {
    // Review focus #5: legacy GoalConfig without defaultStepGoal/stepSplits
    const legacyConfig: GoalConfig = {
      defaultCalorieGoal: DEFAULT_GOAL_CONFIG.defaultCalorieGoal,
      defaultProteinGoal: DEFAULT_GOAL_CONFIG.defaultProteinGoal,
      tolerancePct: 10,
      calorieSplits: [],
      proteinSplits: [],
      updatedAt: '2026-01-01T00:00:00Z',
    };
    const adapter = makeSettingsStorage(legacyConfig);
    const prefs: ThemePreferences = { mode: 'amoled', seedHex: '#6750A4', useWallpaperColor: false };

    render(
      <StorageProvider adapter={adapter}>
        <SettingsTab themePrefs={prefs} onThemeChange={vi.fn()} />
      </StorageProvider>
    );

    const stepInput = await screen.findByLabelText(/Daily Step Goal/i);
    expect((stepInput as HTMLInputElement).value).toBe('10000');

    fireEvent.change(stepInput, { target: { value: '12000' } });
    await waitFor(() => {
      expect(adapter.saveGoalConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          defaultStepGoal: { targetSteps: 12000 },
        })
      );
    });

    // Step Splits section + Health Connect section + Material You wallpaper toggle
    expect(screen.getByText('Step Splits')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Health Connect' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /Match phone wallpaper/i })).toBeInTheDocument();
  });

  it('keeps AMOLED #000000 background enforced when live wallpaper dynamic seed color is applied', () => {
    // Review focus #4: AMOLED + live wallpaper colors keeps surface & background #000000
    applyThemePreferences(
      { mode: 'amoled', seedHex: '#6750A4', useWallpaperColor: true },
      '#E65100'
    );
    expect(document.documentElement.style.getPropertyValue('--md-sys-color-surface').toLowerCase()).toBe('#000000');
    expect(document.documentElement.style.getPropertyValue('--md-sys-color-background').toLowerCase()).toBe('#000000');
    expect(document.documentElement.dataset.theme).toBe('amoled');
  });
});
