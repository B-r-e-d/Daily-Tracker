import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchDailySteps,
  toLocalDateKey,
  toLocalDayEndIso,
  toLocalDayStartIso,
} from '../healthConnect';

describe('healthConnect local timezone bucketing', () => {
  afterEach(() => {
    delete (window as unknown as { Capacitor?: unknown }).Capacitor;
  });

  it('toLocalDateKey uses local calendar date instead of UTC', () => {
    const localLateNight = new Date(2026, 11, 30, 23, 30, 0, 0);
    expect(toLocalDateKey(localLateNight.toISOString())).toBe('2026-12-30');

    const localEarlyMorning = new Date(2026, 11, 31, 0, 30, 0, 0);
    expect(toLocalDateKey(localEarlyMorning.toISOString())).toBe('2026-12-31');

    // Already formatted YYYY-MM-DD passes through verbatim
    expect(toLocalDateKey('2026-12-31')).toBe('2026-12-31');
  });

  it('toLocalDayStartIso and toLocalDayEndIso align to local midnight boundaries', () => {
    const expectedStart = new Date(2026, 11, 31, 0, 0, 0, 0).toISOString();
    const expectedEnd = new Date(2026, 11, 31, 23, 59, 59, 999).toISOString();
    expect(toLocalDayStartIso('2026-12-31')).toBe(expectedStart);
    expect(toLocalDayEndIso('2026-12-31')).toBe(expectedEnd);
  });

  it('fetchDailySteps passes local midnight bounds and buckets samples in local time', async () => {
    const queryAggregated = vi.fn().mockResolvedValue({
      samples: [
        {
          startDate: new Date(2026, 11, 30, 23, 15, 0, 0).toISOString(),
          value: 4200,
        },
        {
          startDate: new Date(2026, 11, 31, 1, 30, 0, 0).toISOString(),
          value: 1850,
        },
      ],
    });

    (window as unknown as { Capacitor?: unknown }).Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        Health: {
          queryAggregated,
        },
      },
    };

    const result = await fetchDailySteps('2026-12-30', '2026-12-31');

    expect(queryAggregated).toHaveBeenCalledWith({
      dataType: 'steps',
      startDate: new Date(2026, 11, 30, 0, 0, 0, 0).toISOString(),
      endDate: new Date(2026, 11, 31, 23, 59, 59, 999).toISOString(),
      bucket: 'day',
      aggregation: 'sum',
    });

    expect(result).toEqual({
      '2026-12-30': 4200,
      '2026-12-31': 1850,
    });
  });
});
