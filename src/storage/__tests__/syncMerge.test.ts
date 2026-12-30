import { describe, it, expect } from 'vitest';
import { DEFAULT_GOAL_CONFIG } from '../../domain/goals';
import { mergeSyncPayloads, type SyncPayload } from '../syncMerge';

function makePayload(partial: Partial<SyncPayload> = {}): SyncPayload {
  return {
    version: 1,
    updatedAt: '2026-12-30T10:00:00.000Z',
    meals: [],
    dayRatings: [],
    goalConfig: {
      ...DEFAULT_GOAL_CONFIG,
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    ...partial,
  };
}

describe('syncMerge', () => {
  it('picks newer updatedAt per MealEntry.id and DayRating.date', () => {
    const local = makePayload({
      meals: [
        {
          id: 'm1',
          date: '2026-12-30',
          slot: 'lunch',
          label: 'Local newer',
          calories: 650,
          protein: 50,
          createdAt: '2026-12-30T12:00:00.000Z',
          updatedAt: '2026-12-30T13:00:00.000Z',
        },
        {
          id: 'm2',
          date: '2026-12-30',
          slot: 'dinner',
          label: 'Local older',
          calories: 500,
          protein: 40,
          createdAt: '2026-12-30T18:00:00.000Z',
          updatedAt: '2026-12-30T18:00:00.000Z',
        },
      ],
      dayRatings: [
        {
          date: '2026-12-30',
          score: 7,
          note: 'Older note',
          updatedAt: '2026-12-30T19:00:00.000Z',
        },
      ],
    });

    const remote = makePayload({
      meals: [
        {
          id: 'm1',
          date: '2026-12-30',
          slot: 'lunch',
          label: 'Remote older',
          calories: 600,
          protein: 45,
          createdAt: '2026-12-30T12:00:00.000Z',
          updatedAt: '2026-12-30T12:30:00.000Z',
        },
        {
          id: 'm2',
          date: '2026-12-30',
          slot: 'dinner',
          label: 'Remote newer',
          calories: 700,
          protein: 55,
          createdAt: '2026-12-30T18:00:00.000Z',
          updatedAt: '2026-12-30T19:30:00.000Z',
        },
      ],
      dayRatings: [
        {
          date: '2026-12-30',
          score: 9,
          note: 'Newer remote note',
          updatedAt: '2026-12-30T21:00:00.000Z',
        },
      ],
    });

    const { merged, needsUpload, needsLocalUpdate } = mergeSyncPayloads(local, remote);
    expect(needsUpload).toBe(true);
    expect(needsLocalUpdate).toBe(true);

    const byId = Object.fromEntries(merged.meals.map((m) => [m.id, m]));
    expect(byId.m1.label).toBe('Local newer');
    expect(byId.m2.label).toBe('Remote newer');
    expect(merged.dayRatings[0].score).toBe(9);
  });

  it('honors newer deletedAt tombstones over older live records', () => {
    const local = makePayload({
      meals: [
        {
          id: 'm-del',
          date: '2026-12-30',
          slot: 'extra',
          label: 'Snack',
          calories: 200,
          protein: 10,
          createdAt: '2026-12-30T10:00:00.000Z',
          updatedAt: '2026-12-30T11:00:00.000Z',
          deletedAt: '2026-12-30T11:00:00.000Z',
        },
      ],
    });
    const remote = makePayload({
      meals: [
        {
          id: 'm-del',
          date: '2026-12-30',
          slot: 'extra',
          label: 'Snack',
          calories: 200,
          protein: 10,
          createdAt: '2026-12-30T10:00:00.000Z',
          updatedAt: '2026-12-30T10:05:00.000Z',
        },
      ],
    });

    const { merged, needsUpload, needsLocalUpdate } = mergeSyncPayloads(local, remote);
    expect(merged.meals[0].deletedAt).toBe('2026-12-30T11:00:00.000Z');
    expect(needsUpload).toBe(true);
    expect(needsLocalUpdate).toBe(false);
  });

  it('picks newer GoalConfig.updatedAt', () => {
    const local = makePayload({
      goalConfig: {
        ...DEFAULT_GOAL_CONFIG,
        defaultCalorieGoal: { targetCalories: 2000, mode: 'cut' },
        updatedAt: '2026-12-20T00:00:00.000Z',
      },
    });
    const remote = makePayload({
      goalConfig: {
        ...DEFAULT_GOAL_CONFIG,
        defaultCalorieGoal: { targetCalories: 2700, mode: 'bulk' },
        updatedAt: '2026-12-25T00:00:00.000Z',
      },
    });

    const { merged, needsUpload, needsLocalUpdate } = mergeSyncPayloads(local, remote);
    expect(merged.goalConfig.defaultCalorieGoal.targetCalories).toBe(2700);
    expect(needsLocalUpdate).toBe(true);
    expect(needsUpload).toBe(false);
  });

  it('reports needsUpload: false and needsLocalUpdate: false for identical payloads', () => {
    const payload = makePayload({
      meals: [
        {
          id: 'm1',
          date: '2026-12-30',
          slot: 'breakfast',
          label: 'Oats',
          calories: 400,
          protein: 30,
          createdAt: '2026-12-30T08:00:00.000Z',
          updatedAt: '2026-12-30T08:00:00.000Z',
        },
      ],
    });
    const res = mergeSyncPayloads(payload, structuredClone(payload));
    expect(res.needsUpload).toBe(false);
    expect(res.needsLocalUpdate).toBe(false);
  });
});
