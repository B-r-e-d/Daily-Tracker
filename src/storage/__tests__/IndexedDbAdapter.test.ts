import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { IndexedDbAdapter } from '../IndexedDbAdapter';
import type { MealEntry } from '../../domain/types';

describe('IndexedDbAdapter', () => {
  let adapter: IndexedDbAdapter;
  let dbCounter = 0;

  beforeEach(() => {
    dbCounter += 1;
    adapter = new IndexedDbAdapter(`daily-tracker-test-${Date.now()}-${dbCounter}`);
  });

  it('saves, queries by date/range, and deletes a meal along with its orphaned photo blob', async () => {
    const blob = new Blob(['fake-image-bytes'], { type: 'image/jpeg' });
    const photoId = await adapter.savePhoto(blob);
    expect(await adapter.getPhoto(photoId)).not.toBeNull();

    const meal: MealEntry = {
      id: 'm1',
      date: '2026-06-15',
      slot: 'lunch',
      label: 'Chicken Bowl',
      photoId,
      calories: 650,
      protein: 52,
      createdAt: '2026-06-15T12:00:00.000Z',
      updatedAt: '2026-06-15T12:00:00.000Z',
    };
    await adapter.saveMeal(meal);

    const byDate = await adapter.getMealsByDate('2026-06-15');
    expect(byDate).toHaveLength(1);
    expect(byDate[0].protein).toBe(52);

    const inRange = await adapter.getMealsInRange('2026-06-01', '2026-06-30');
    expect(inRange).toHaveLength(1);

    await adapter.deleteMeal('m1');
    expect(await adapter.getMealsByDate('2026-06-15')).toHaveLength(0);
    // Orphaned photo blob must be cleaned up
    expect(await adapter.getPhoto(photoId)).toBeNull();
  });

  it('upserts DayRating by date and queries ranges', async () => {
    await adapter.saveDayRating({
      date: '2026-06-15',
      score: 7,
      note: 'Good focus',
      updatedAt: '2026-06-15T20:00:00.000Z',
    });
    await adapter.saveDayRating({
      date: '2026-06-15',
      score: 9,
      note: 'Great workout too',
      updatedAt: '2026-06-15T21:00:00.000Z',
    });

    const single = await adapter.getDayRating('2026-06-15');
    expect(single?.score).toBe(9);
    expect(single?.note).toBe('Great workout too');

    const range = await adapter.getDayRatingsInRange('2026-06-01', '2026-06-30');
    expect(range).toHaveLength(1);
  });

  it('exports and imports backups with and without photos in replace and merge modes', async () => {
    const blob = new Blob(['photo-data'], { type: 'image/webp' });
    const photoId = await adapter.savePhoto(blob);

    await adapter.saveMeal({
      id: 'm-photo',
      date: '2026-07-01',
      slot: 'breakfast',
      label: 'Oats & Whey',
      photoId,
      calories: 480,
      protein: 38,
      createdAt: '2026-07-01T08:00:00.000Z',
      updatedAt: '2026-07-01T08:00:00.000Z',
    });
    await adapter.saveDayRating({
      date: '2026-07-01',
      score: 8,
      note: 'Solid start',
      updatedAt: '2026-07-01T21:00:00.000Z',
    });

    const bundleWithPhotos = await adapter.exportAll(true);
    expect(bundleWithPhotos.photos).toHaveLength(1);

    const bundleNoPhotos = await adapter.exportAll(false);
    expect(bundleNoPhotos.photos).toBeUndefined();

    // Import without photos into fresh adapter (replace)
    const target = new IndexedDbAdapter(`daily-tracker-target-${Date.now()}-${dbCounter}`);
    await target.importAll(bundleNoPhotos, 'replace');
    const importedMeals = await target.getMealsByDate('2026-07-01');
    expect(importedMeals).toHaveLength(1);
    expect(await target.getPhoto(photoId)).toBeNull();

    // Merge another meal into target, then import bundleWithPhotos in merge mode
    await target.saveMeal({
      id: 'm-local',
      date: '2026-07-02',
      slot: 'dinner',
      label: 'Salmon',
      calories: 700,
      protein: 48,
      createdAt: '2026-07-02T19:00:00.000Z',
      updatedAt: '2026-07-02T19:00:00.000Z',
    });
    await target.importAll(bundleWithPhotos, 'merge');
    expect(await target.getMealsInRange('2026-07-01', '2026-07-05')).toHaveLength(2);
    expect(await target.getPhoto(photoId)).not.toBeNull();
  });
});
