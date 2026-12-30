import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchDailySteps,
  hasHealthPermissions,
  isHealthConnectAvailable,
  requestHealthPermissions,
} from '../healthConnect';
import { getAndroidDynamicSeedColor, isDynamicColorSupported } from '../dynamicColor';

describe('Task 2: Platform-safe native bridges in non-native web/Vitest environment', () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).Capacitor;
    vi.restoreAllMocks();
  });

  it('healthConnect helpers safely return false / {} without throwing on web', async () => {
    await expect(isHealthConnectAvailable()).resolves.toBe(false);
    await expect(hasHealthPermissions()).resolves.toBe(false);
    await expect(requestHealthPermissions()).resolves.toBe(false);
    await expect(fetchDailySteps('2026-06-01', '2026-06-07')).resolves.toEqual({});
  });

  it('dynamicColor helpers safely return false / null without throwing on web', async () => {
    await expect(isDynamicColorSupported()).resolves.toBe(false);
    await expect(getAndroidDynamicSeedColor()).resolves.toBeNull();
  });

  it('healthConnect parses daily aggregated steps when native Android plugin is present', async () => {
    (window as unknown as Record<string, unknown>).Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        Health: {
          isAvailable: vi.fn().mockResolvedValue({ available: true }),
          checkAuthorization: vi.fn().mockResolvedValue({ readAuthorized: ['steps'] }),
          requestAuthorization: vi.fn().mockResolvedValue({ readAuthorized: ['steps'] }),
          queryAggregated: vi.fn().mockResolvedValue({
            samples: [
              { startDate: '2026-06-01T00:00:00.000Z', value: 8420.4 },
              { startDate: '2026-06-02T00:00:00.000Z', value: 11250 },
            ],
          }),
        },
      },
    };

    await expect(isHealthConnectAvailable()).resolves.toBe(true);
    await expect(hasHealthPermissions()).resolves.toBe(true);
    await expect(requestHealthPermissions()).resolves.toBe(true);
    const steps = await fetchDailySteps('2026-06-01', '2026-06-02');
    expect(steps['2026-06-01']).toBe(8420);
    expect(steps['2026-06-02']).toBe(11250);
  });

  it('dynamicColor returns validated #RRGGBB seed hex when Android 12+ plugin responds', async () => {
    (window as unknown as Record<string, unknown>).Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        DynamicColor: {
          getSeedColor: vi.fn().mockResolvedValue({ hex: '#3B6939', supported: true }),
        },
      },
    };

    await expect(isDynamicColorSupported()).resolves.toBe(true);
    await expect(getAndroidDynamicSeedColor()).resolves.toBe('#3B6939');
  });
});
