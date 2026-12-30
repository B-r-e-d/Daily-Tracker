import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { DEFAULT_GOAL_CONFIG } from '../../../domain/goals';
import type { DayRating, GoalConfig, MealEntry } from '../../../domain/types';
import { StorageProvider } from '../../../storage/StorageContext';
import type { StorageAdapter } from '../../../storage/StorageAdapter';
import { MealSlotBreakdownCard } from '../MealSlotBreakdownCard';
import { StatsTab } from '../StatsTab';

function makeAdapter(meals: MealEntry[], ratings: DayRating[]): StorageAdapter {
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

describe('StatsTab Mood chip, Expanded Year modal, and Meal-Slot Split layout', () => {
  it('renders 5-chip metric strip including Mood and switches to 10-shade Mood Heatmap', async () => {
    const year = new Date().getFullYear();
    const sampleDate = `${year}-03-14`;
    const adapter = makeAdapter([], [
      { date: sampleDate, score: 10, note: 'Peak day', updatedAt: `${sampleDate}T20:00:00Z` },
    ]);

    render(
      <StorageProvider adapter={adapter}>
        <StatsTab />
      </StorageProvider>
    );

    const strip = screen.getByRole('radiogroup', { name: 'Stats metric' });
    expect(within(strip).getByRole('radio', { name: 'All' })).toBeInTheDocument();
    expect(within(strip).getByRole('radio', { name: 'Calories' })).toBeInTheDocument();
    expect(within(strip).getByRole('radio', { name: 'Protein' })).toBeInTheDocument();
    expect(within(strip).getByRole('radio', { name: 'Steps' })).toBeInTheDocument();
    const moodChip = within(strip).getByRole('radio', { name: 'Mood' });
    expect(moodChip).toBeInTheDocument();

    fireEvent.click(moodChip);

    await waitFor(() => {
      expect(screen.getByText('Mood Heatmap')).toBeInTheDocument();
      const cell = document.querySelector(`[data-year-date="${sampleDate}"]`) as HTMLElement | null;
      expect(cell).not.toBeNull();
      // Score 10 -> rich emerald #15804B (rgb(21, 128, 75))
      expect(cell!.style.backgroundColor).toBe('rgb(21, 128, 75)');
    });
  });

  it('opens full-screen 12-month expanded Year view and opens DayDetailSheet on top when a day is tapped', async () => {
    const year = new Date().getFullYear();
    const sampleDate = `${year}-05-10`;
    const adapter = makeAdapter([], [
      { date: sampleDate, score: 8, note: 'Great run', updatedAt: `${sampleDate}T20:00:00Z` },
    ]);

    render(
      <StorageProvider adapter={adapter}>
        <StatsTab />
      </StorageProvider>
    );

    // Wait for async ratings load so sampleDate has its rating populated
    await waitFor(() => {
      const yearCell = document.querySelector(`[data-year-date="${sampleDate}"]`);
      expect(yearCell?.getAttribute('data-status')).toBe('green');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Expand year view' }));

    const dialog = screen.getByRole('dialog', { name: `Master Grid ${year} full year view` });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText('Jan')).toBeInTheDocument();
    expect(within(dialog).getByText('Dec')).toBeInTheDocument();

    const dayBtn = dialog.querySelector(`[data-expanded-date="${sampleDate}"]`) as HTMLButtonElement;
    expect(dayBtn).not.toBeNull();
    fireEvent.click(dayBtn);

    await waitFor(() => {
      expect(screen.getByText('Great run')).toBeInTheDocument();
    });
  });

  it('renders Meal-Slot Split with 4 non-wrapping full-width legend rows', () => {
    const today = new Date().toISOString().slice(0, 10);
    render(
      <MealSlotBreakdownCard
        meals={[
          {
            id: '1',
            date: today,
            slot: 'breakfast',
            label: 'Oats',
            calories: 650,
            protein: 35,
            createdAt: `${today}T08:00:00Z`,
            updatedAt: `${today}T08:00:00Z`,
          },
        ]}
      />
    );

    expect(screen.getByText('Meal-Slot Split')).toBeInTheDocument();
    expect(screen.getByText('Breakfast')).toBeInTheDocument();
    expect(screen.getByText('Lunch')).toBeInTheDocument();
    expect(screen.getByText('Dinner')).toBeInTheDocument();
    expect(screen.getByText('Extra / Snacks')).toBeInTheDocument();
  });

  it('hides Month dots legend on Year and Week views and shows continuous progress in Week view', async () => {
    const now = new Date();
    const year = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    // Use the 15th of the current month so Week view (anchored to the 15th) includes it
    const day15 = `${year}-${mm}-15`;
    const day16 = `${year}-${mm}-16`;
    const adapter = makeAdapter([], [
      { date: day15, steps: 7528, note: '', updatedAt: `${day15}T20:00:00Z` },
      { date: day16, steps: 1252, note: '', updatedAt: `${day16}T20:00:00Z` },
    ]);

    render(
      <StorageProvider adapter={adapter}>
        <StatsTab />
      </StorageProvider>
    );

    await waitFor(() => {
      const yearCell = document.querySelector(`[data-year-date="${day15}"]`);
      expect(yearCell?.getAttribute('data-status')).toBe('red');
    });

    // Year view: Month dots legend MUST be hidden
    expect(screen.queryByText(/Month dots:/i)).not.toBeInTheDocument();

    // Month view: Month dots legend MUST be visible
    fireEvent.click(screen.getByRole('radio', { name: 'Month' }));
    expect(screen.getByText(/Month dots:/i)).toBeInTheDocument();

    // Week view: Month dots legend MUST be hidden again, and continuous % shown (75%, 13%)
    fireEvent.click(screen.getByRole('radio', { name: 'Week' }));
    expect(screen.queryByText(/Month dots:/i)).not.toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('13%')).toBeInTheDocument();
  });
});
