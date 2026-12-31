import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MealEntrySheet } from '../MealEntrySheet';
import type { MealEntry } from '../../../domain/types';
import * as barcodeScanner from '../../../native/barcodeScanner';
import * as barcodeCache from '../../../storage/barcodeCache';

describe('MealEntrySheet', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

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

  it('allows explicitly confirming 0g protein via Set 0g chip (e.g. black coffee)', async () => {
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

    await user.click(screen.getByRole('button', { name: /set 0g/i }));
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

  it('populates label, calories, and protein without copying photo when picking from Common Meals dropdown', async () => {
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

    await user.click(screen.getByRole('button', { name: /common meals/i }));
    await user.click(screen.getByRole('button', { name: /^Greek Yogurt & Oats/i }));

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

  it('scans a cached barcode, recalculates macros live on grams edit, and persists lastGrams on save', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);

    vi.spyOn(barcodeScanner, 'scanBarcodeNative').mockResolvedValue({ barcode: '8901234567890' });
    barcodeCache.saveCachedBarcode({
      barcode: '8901234567890',
      name: 'Protein Granola',
      kcalPer100g: 480,
      proteinPer100g: 20,
      lastGrams: 50,
      updatedAt: '2026-12-30T10:00:00.000Z',
    });

    render(
      <MealEntrySheet
        open
        date="2026-12-30"
        initialSlot="breakfast"
        currentDayCalories={0}
        currentDayProtein={0}
        onClose={vi.fn()}
        onSave={onSave}
      />
    );

    await user.click(screen.getByRole('button', { name: /^scan$/i }));

    expect(screen.getByPlaceholderText(/what did you eat/i)).toHaveValue('Protein Granola');
    const gramsInput = screen.getByLabelText(/serving grams/i);
    expect(gramsInput).toHaveValue(50);

    // Edit grams from 50 -> 40 (480*0.4 = 192 kcal, 20*0.4 = 8g protein)
    fireEvent.change(gramsInput, { target: { value: '40' } });
    expect(screen.getByText(/0 → 192 kcal/i)).toBeInTheDocument();
    expect(screen.getByText(/0 → 8 g/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /save meal/i }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        label: 'Protein Granola',
        calories: 192,
        protein: 8,
      }),
      null
    );
    expect(barcodeCache.getCachedBarcode('8901234567890')?.lastGrams).toBe(40);
  });

  it('provides separate camera (capture="environment") and gallery upload (no capture) inputs', () => {
    render(
      <MealEntrySheet
        open
        date="2026-12-30"
        initialSlot="lunch"
        currentDayCalories={0}
        currentDayProtein={0}
        onClose={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />
    );

    const cameraInput = screen.getByTestId('meal-camera-input');
    const uploadInput = screen.getByTestId('meal-upload-input');

    expect(cameraInput).toHaveAttribute('capture', 'environment');
    expect(uploadInput).not.toHaveAttribute('capture');
    expect(screen.getByRole('button', { name: /take photo/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /upload/i })).toBeInTheDocument();
  });
});
