import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildCommonMeals,
  canonicalizeMealKey,
  loadPinnedMealKeys,
  togglePinnedMealKey,
} from '../commonMeals';
import type { MealEntry, MealSlot } from '../types';

function makeMeal(
  id: string,
  label: string,
  calories: number,
  protein: number,
  date: string,
  slot: MealSlot = 'lunch',
  deletedAt?: string
): MealEntry {
  return {
    id,
    date,
    slot,
    label,
    calories,
    protein,
    createdAt: `${date}T12:00:00.000Z`,
    updatedAt: `${date}T12:00:00.000Z`,
    deletedAt,
  };
}

describe('commonMeals domain matcher', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('merges Hindi/English synonyms and quantity prefixes into one group', () => {
    const meals: MealEntry[] = [
      makeMeal('1', 'dal chawal', 520, 18, '2026-12-20'),
      makeMeal('2', 'Dal Rice', 540, 20, '2026-12-25'),
      makeMeal('3', '1 bowl daal chawal', 560, 21, '2026-12-30'),
    ];

    const groups = buildCommonMeals(meals, {
      activeSlot: 'lunch',
      sort: 'most_used',
      pinnedKeys: new Set(),
    });

    expect(groups).toHaveLength(1);
    expect(groups[0].count).toBe(3);
    expect(groups[0].label).toBe('1 bowl daal chawal');
    expect(groups[0].calories).toBe(560);
    expect(groups[0].protein).toBe(21);
  });

  it('merges minor typos via synonyms and Levenshtein similarity', () => {
    const meals: MealEntry[] = [
      makeMeal('1', 'Paneer Bhurji', 380, 26, '2026-12-22'),
      makeMeal('2', 'Panner Bhurji', 400, 28, '2026-12-28'),
      makeMeal('3', 'Chicken Biriyani', 680, 36, '2026-12-21'),
      makeMeal('4', 'Chicken Biryani', 700, 38, '2026-12-29'),
    ];

    const groups = buildCommonMeals(meals, {
      activeSlot: 'lunch',
      sort: 'recent',
      pinnedKeys: new Set(),
    });

    expect(groups).toHaveLength(2);
    expect(groups[0].count).toBe(2);
    expect(groups[1].count).toBe(2);
  });

  it('excludes soft-deleted meals', () => {
    const meals: MealEntry[] = [
      makeMeal('1', 'Oats & Whey', 420, 35, '2026-12-29', 'breakfast'),
      makeMeal('2', 'Oats & Whey', 420, 35, '2026-12-30', 'breakfast', '2026-12-30T13:00:00.000Z'),
    ];

    const groups = buildCommonMeals(meals, {
      activeSlot: 'breakfast',
      sort: 'most_used',
      pinnedKeys: new Set(),
    });

    expect(groups).toHaveLength(1);
    expect(groups[0].count).toBe(1);
  });

  it('supports all 4 sort modes and always keeps pinned meals first', () => {
    const meals: MealEntry[] = [
      makeMeal('1', 'Whey Shake', 140, 28, '2026-12-20', 'extra'),
      makeMeal('2', 'Chicken Breast', 320, 52, '2026-12-22', 'dinner'),
      makeMeal('3', 'Dal Chawal', 550, 18, '2026-12-30', 'lunch'),
      makeMeal('4', 'Dal Chawal', 550, 18, '2026-12-29', 'lunch'),
      makeMeal('5', 'Dal Chawal', 550, 18, '2026-12-28', 'lunch'),
    ];

    const pinnedKey = canonicalizeMealKey('Whey Shake');
    const pinnedKeys = new Set([pinnedKey]);

    const mostUsed = buildCommonMeals(meals, { activeSlot: 'lunch', sort: 'most_used', pinnedKeys });
    expect(mostUsed.map((g) => g.label)).toEqual(['Whey Shake', 'Dal Chawal', 'Chicken Breast']);

    const recent = buildCommonMeals(meals, { activeSlot: 'lunch', sort: 'recent', pinnedKeys });
    expect(recent.map((g) => g.label)).toEqual(['Whey Shake', 'Dal Chawal', 'Chicken Breast']);

    const highProt = buildCommonMeals(meals, { activeSlot: 'lunch', sort: 'high_protein', pinnedKeys });
    expect(highProt.map((g) => g.label)).toEqual(['Whey Shake', 'Chicken Breast', 'Dal Chawal']);

    const lowCal = buildCommonMeals(meals, { activeSlot: 'lunch', sort: 'low_cal', pinnedKeys });
    expect(lowCal.map((g) => g.label)).toEqual(['Whey Shake', 'Chicken Breast', 'Dal Chawal']);
  });

  it('persists pinned meal keys in localStorage', () => {
    expect(loadPinnedMealKeys().size).toBe(0);
    const afterPin = togglePinnedMealKey('lentil rice');
    expect(afterPin.has('lentil rice')).toBe(true);
    expect(loadPinnedMealKeys().has('lentil rice')).toBe(true);

    const afterUnpin = togglePinnedMealKey('lentil rice');
    expect(afterUnpin.has('lentil rice')).toBe(false);
  });
});
