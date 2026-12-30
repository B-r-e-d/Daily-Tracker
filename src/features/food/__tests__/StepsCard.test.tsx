import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { todayKey } from '../../../domain/dateUtils';
import { DEFAULT_GOAL_CONFIG } from '../../../domain/goals';
import type { DayRating, GoalConfig, MealEntry } from '../../../domain/types';
import { StorageProvider } from '../../../storage/StorageContext';
import type { StorageAdapter } from '../../../storage/StorageAdapter';
import { FoodTab } from '../FoodTab';
import { StepsCard } from '../StepsCard';

function makeMockStorage(initialRating: DayRating | null) {
  let storedRating: DayRating | null = initialRating ? { ...initialRating } : null;
  const saveDayRating = vi.fn(async (rating: DayRating) => {
    storedRating = { ...rating };
    return storedRating;
  });

  const adapter: StorageAdapter = {
    getMealsByDate: vi.fn(async (): Promise<MealEntry[]> => []),
    getMealsInRange: vi.fn(async (): Promise<MealEntry[]> => []),
    saveMeal: vi.fn(async (m) => m),
    deleteMeal: vi.fn(async () => {}),
    getDayRating: vi.fn(async () => storedRating),
    getDayRatingsInRange: vi.fn(async () => (storedRating ? [storedRating] : [])),
    saveDayRating,
    getGoalConfig: vi.fn(async (): Promise<GoalConfig> => DEFAULT_GOAL_CONFIG),
    saveGoalConfig: vi.fn(async (c) => c),
    savePhoto: vi.fn(async () => 'p1'),
    getPhoto: vi.fn(async () => null),
    deletePhoto: vi.fn(async () => {}),
    exportAll: vi.fn(),
    importAll: vi.fn(),
    clearAll: vi.fn(),
  };

  return { adapter, saveDayRating };
}

describe('Task 3: StepsCard & FoodTab non-destructive step updates + silent auto-sync', () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).Capacitor;
    vi.restoreAllMocks();
  });

  it('StepsCard displays formatted steps and allows manual entry', async () => {
    const onSaveSteps = vi.fn().mockResolvedValue(undefined);
    render(
      <StepsCard
        steps={7420}
        targetSteps={10000}
        tolerancePct={10}
        canSync={false}
        syncing={false}
        onSaveSteps={onSaveSteps}
        onSync={vi.fn()}
      />
    );

    expect(screen.getByText(/7,420/)).toBeInTheDocument();
    expect(screen.getByText(/10,000 steps/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /edit steps/i }));
    const input = screen.getByLabelText(/step count/i);
    fireEvent.change(input, { target: { value: '9500' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => {
      expect(onSaveSteps).toHaveBeenCalledWith(9500);
    });
  });

  it('FoodTab manual step edit preserves existing score, note, and weightKg on DayRating', async () => {
    const existing: DayRating = {
      date: '2026-06-10',
      score: 8,
      note: 'Great run',
      weightKg: 74.1,
      updatedAt: '2026-06-10T08:00:00.000Z',
    };
    const { adapter, saveDayRating } = makeMockStorage(existing);

    render(
      <StorageProvider adapter={adapter}>
        <FoodTab date="2026-06-10" onDateChange={vi.fn()} />
      </StorageProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /edit steps/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /edit steps/i }));
    const input = screen.getByLabelText(/step count/i);
    fireEvent.change(input, { target: { value: '8500' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => {
      expect(saveDayRating).toHaveBeenCalled();
    });

    const saved = saveDayRating.mock.calls[0][0];
    expect(saved.steps).toBe(8500);
    expect(saved.score).toBe(8);
    expect(saved.note).toBe('Great run');
    expect(saved.weightKg).toBe(74.1);
  });

  it('FoodTab silently auto-syncs last 7 days on mount when Health Connect permission is already granted', async () => {
    const requestAuth = vi.fn().mockResolvedValue({ readAuthorized: ['steps'] });
    const queryAggregated = vi.fn().mockResolvedValue({
      samples: [{ startDate: `${todayKey()}T00:00:00.000Z`, value: 10400 }],
    });
    (window as unknown as Record<string, unknown>).Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        Health: {
          isAvailable: vi.fn().mockResolvedValue({ available: true }),
          checkAuthorization: vi.fn().mockResolvedValue({ readAuthorized: ['steps'] }),
          requestAuthorization: requestAuth,
          queryAggregated,
        },
      },
    };

    const today = todayKey();
    const existing: DayRating = {
      date: today,
      score: 9,
      note: 'Sunny',
      weightKg: 73.5,
      updatedAt: '2026-06-10T07:00:00.000Z',
    };
    const { adapter, saveDayRating } = makeMockStorage(existing);

    render(
      <StorageProvider adapter={adapter}>
        <FoodTab date={today} onDateChange={vi.fn()} />
      </StorageProvider>
    );

    await waitFor(() => {
      expect(saveDayRating).toHaveBeenCalled();
    });

    // Must not prompt for permissions during silent auto-sync
    expect(requestAuth).not.toHaveBeenCalled();
    const saved = saveDayRating.mock.calls[0][0];
    expect(saved.steps).toBe(10400);
    expect(saved.score).toBe(9);
    expect(saved.note).toBe('Sunny');
    expect(saved.weightKg).toBe(73.5);
  });
});
