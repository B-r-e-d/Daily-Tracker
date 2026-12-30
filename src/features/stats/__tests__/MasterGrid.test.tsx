import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { DEFAULT_GOAL_CONFIG } from '../../../domain/goals';
import type { DayRating, GoalConfig, MealEntry } from '../../../domain/types';
import { StorageProvider } from '../../../storage/StorageContext';
import type { StorageAdapter } from '../../../storage/StorageAdapter';
import { StatsTab } from '../StatsTab';

function makeStatsStorage(meals: MealEntry[], ratings: DayRating[]): StorageAdapter {
  return {
    getMealsByDate: vi.fn(async () => []),
    getMealsInRange: vi.fn(async () => meals),
    saveMeal: vi.fn(async (m) => m),
    deleteMeal: vi.fn(async () => {}),
    getDayRating: vi.fn(async () => null),
    getDayRatingsInRange: vi.fn(async () => ratings),
    saveDayRating: vi.fn(async (r) => r),
    getGoalConfig: vi.fn(async (): Promise<GoalConfig> => DEFAULT_GOAL_CONFIG),
    saveGoalConfig: vi.fn(async (c) => c),
    savePhoto: vi.fn(async () => 'p1'),
    getPhoto: vi.fn(async () => null),
    deletePhoto: vi.fn(async () => {}),
    exportAll: vi.fn(),
    importAll: vi.fn(),
    clearAll: vi.fn(),
  };
}

describe('Task 4: Unified StatsTab Metric Toggle & Master Grid', () => {
  it('renders Master Grid with blended green in Year view and 4 pillar dots (with unlogged neutral outline) in Month view', async () => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const sampleDate = `${yyyy}-${mm}-15`;

    const meals: MealEntry[] = [
      {
        id: 'm1',
        date: sampleDate,
        slot: 'lunch',
        label: 'Chicken Rice',
        calories: 2000,
        protein: 160,
        createdAt: `${sampleDate}T12:00:00Z`,
        updatedAt: `${sampleDate}T12:00:00Z`,
      },
    ];
    // Review focus #1: score 9, green cal, green prot, steps undefined -> blended green, 4th dot unlogged
    const ratings: DayRating[] = [
      {
        date: sampleDate,
        score: 9,
        note: 'Solid day',
        updatedAt: `${sampleDate}T21:00:00Z`,
      },
    ];

    const adapter = makeStatsStorage(meals, ratings);

    render(
      <StorageProvider adapter={adapter}>
        <StatsTab />
      </StorageProvider>
    );

    // Unified toggle options All | Calories | Protein | Steps
    const metricGroup = screen.getByRole('radiogroup', { name: 'Stats metric' });
    expect(within(metricGroup).getByRole('radio', { name: 'All' })).toBeInTheDocument();
    expect(within(metricGroup).getByRole('radio', { name: 'Calories' })).toBeInTheDocument();
    expect(within(metricGroup).getByRole('radio', { name: 'Protein' })).toBeInTheDocument();
    expect(within(metricGroup).getByRole('radio', { name: 'Steps' })).toBeInTheDocument();

    // Year view cell for sampleDate must carry blended green status
    await waitFor(() => {
      const yearCell = document.querySelector(`[data-year-date="${sampleDate}"]`);
      expect(yearCell).not.toBeNull();
      expect(yearCell?.getAttribute('data-status')).toBe('green');
    });

    // Switch to Month view and verify 4 pillar dots on sampleDate
    fireEvent.click(screen.getByRole('radio', { name: 'Month' }));

    await waitFor(() => {
      const monthTile = document.querySelector(`[data-month-date="${sampleDate}"]`);
      expect(monthTile).not.toBeNull();
      const dots = monthTile!.querySelectorAll('[data-pillar-dot]');
      expect(dots.length).toBe(4);
      expect(dots[0].getAttribute('data-pillar-status')).toBe('green'); // Mood
      expect(dots[1].getAttribute('data-pillar-status')).toBe('green'); // Calories
      expect(dots[2].getAttribute('data-pillar-status')).toBe('green'); // Protein
      expect(dots[3].getAttribute('data-pillar-status')).toBe('unlogged'); // Steps unlogged -> neutral outline
    });
  });
});
