import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MealEntrySheet } from '../MealEntrySheet';
import type { MealEntry } from '../../../domain/types';

describe('MealEntrySheet', () => {
  it('blocks save until text/photo AND protein are provided or 0g is confirmed, and shows live totals', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <MealEntrySheet
        open
        date="2026-12-30"
        initialSlot="lunch"
        currentDayCalories={1000}
        currentDayProtein={60}
        onClose={vi.fn()}
        onSave={onSave}
      />
    );

    const saveBtn = screen.getByRole('button', { name: /save meal/i });
    expect(saveBtn).toBeDisabled();

    // Enter text only -> still disabled because protein isn't confirmed/set
    await user.type(screen.getByPlaceholderText(/what did you eat/i), 'Grilled Chicken');
    expect(saveBtn).toBeDisabled();

    // Adjust calories slider to 450 and protein slider to 42
    fireEvent.change(screen.getByRole('slider', { name: /calories/i }), { target: { value: '450' } });
    fireEvent.change(screen.getByRole('slider', { name: /protein/i }), { target: { value: '42' } });

    expect(saveBtn).toBeEnabled();
    expect(screen.getByText(/1,000 → 1,450 kcal/i)).toBeInTheDocument();
    expect(screen.getByText(/60 → 102 g/i)).toBeInTheDocument();

    await user.click(saveBtn);
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        slot: 'lunch',
        label: 'Grilled Chicken',
        calories: 450,
        protein: 42,
      }),
      null
    );
  });

  it('allows explicitly confirming 0g protein (e.g. black coffee)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <MealEntrySheet
        open
        date="2026-12-30"
        initialSlot="extra"
        currentDayCalories={500}
        currentDayProtein={30}
        onClose={vi.fn()}
        onSave={onSave}
      />
    );

    await user.type(screen.getByPlaceholderText(/what did you eat/i), 'Black Coffee');
    const saveBtn = screen.getByRole('button', { name: /save meal/i });
    expect(saveBtn).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /confirm 0g protein/i }));
    expect(saveBtn).toBeEnabled();
  });

  it('updates live total preview without double-counting when editing an existing meal', () => {
    const existing: MealEntry = {
      id: 'm1',
      date: '2026-12-30',
      slot: 'breakfast',
      label: 'Oats',
      calories: 400,
      protein: 25,
      createdAt: '2026-12-30T08:00:00.000Z',
      updatedAt: '2026-12-30T08:00:00.000Z',
    };

    render(
      <MealEntrySheet
        open
        date="2026-12-30"
        initialSlot="breakfast"
        editingMeal={existing}
        currentDayCalories={1000}
        currentDayProtein={70}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />
    );

    fireEvent.change(screen.getByRole('slider', { name: /calories/i }), { target: { value: '500' } });
    // 1000 - 400 + 500 = 1100 (not 1500)
    expect(screen.getByText(/1,000 → 1,100 kcal/i)).toBeInTheDocument();
  });

  it('populates label, calories, and protein without copying photo when tapping a Recent meal chip', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const recentMeals: MealEntry[] = [
      {
        id: 'r1',
        date: '2026-12-29',
        slot: 'breakfast',
        label: 'Greek Yogurt & Oats',
        photoId: 'old-photo-123',
        calories: 460,
        protein: 38,
        createdAt: '2026-12-29T08:00:00.000Z',
        updatedAt: '2026-12-29T08:00:00.000Z',
      },
    ];

    render(
      <MealEntrySheet
        open
        date="2026-12-30"
        initialSlot="breakfast"
        recentMeals={recentMeals}
        currentDayCalories={0}
        currentDayProtein={0}
        onClose={vi.fn()}
        onSave={onSave}
      />
    );

    await user.click(screen.getByRole('button', { name: /Greek Yogurt & Oats/i }));

    expect(screen.getByPlaceholderText(/what did you eat/i)).toHaveValue('Greek Yogurt & Oats');
    const saveBtn = screen.getByRole('button', { name: /save meal/i });
    expect(saveBtn).toBeEnabled();

    await user.click(saveBtn);
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        slot: 'breakfast',
        label: 'Greek Yogurt & Oats',
        calories: 460,
        protein: 38,
        photoId: undefined,
      }),
      null
    );
  });
});
