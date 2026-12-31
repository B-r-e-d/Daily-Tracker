import { mergeStepsIntoRating } from '../domain/stats';
import type { StorageAdapter } from '../storage/StorageAdapter';

const LAST_STEP_SYNC_KEY = 'daily-tracker-last-step-sync-v1';

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    Health?: HealthPluginApi;
    App?: {
      addListener?: (
        eventName: 'appStateChange',
        cb: (state: { isActive: boolean }) => void
      ) => Promise<{ remove: () => Promise<void> }> | { remove: () => void };
    };
  };
}

interface HealthSample {
  startDate?: string;
  endDate?: string;
  value?: number;
  sourceId?: string;
  sourceName?: string;
}

interface HealthPluginApi {
  isAvailable?: () => Promise<{ available?: boolean }>;
  checkAuthorization?: (opts: { read: string[] }) => Promise<{ readAuthorized?: string[] }>;
  requestAuthorization?: (opts: { read: string[] }) => Promise<{ readAuthorized?: string[] }>;
  queryAggregated?: (opts: {
    dataType: string;
    startDate: string;
    endDate: string;
    bucket?: 'day' | 'hour';
    aggregation?: 'sum';
  }) => Promise<{ samples?: HealthSample[] }>;
  readSamples?: (opts: {
    dataType: string;
    startDate: string;
    endDate: string;
    limit?: number;
  }) => Promise<{ samples?: HealthSample[] }>;
}

function getCapacitor(): CapacitorGlobal | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return cap ?? null;
}

export function isNativePlatform(): boolean {
  try {
    return Boolean(getCapacitor()?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function isNativeAndroid(): boolean {
  try {
    const cap = getCapacitor();
    return Boolean(cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'android');
  } catch {
    return false;
  }
}

function getHealthPlugin(): HealthPluginApi | null {
  const cap = getCapacitor();
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.Health ?? null;
}

export async function isHealthConnectAvailable(): Promise<boolean> {
  const plugin = getHealthPlugin();
  if (!plugin?.isAvailable) return false;
  try {
    const res = await plugin.isAvailable();
    return Boolean(res?.available);
  } catch {
    return false;
  }
}

export async function hasHealthPermissions(): Promise<boolean> {
  const plugin = getHealthPlugin();
  if (!plugin?.checkAuthorization) return false;
  try {
    const res = await plugin.checkAuthorization({ read: ['steps'] });
    return Array.isArray(res?.readAuthorized) && res.readAuthorized.includes('steps');
  } catch {
    return false;
  }
}

export async function requestHealthPermissions(): Promise<boolean> {
  const plugin = getHealthPlugin();
  if (!plugin?.requestAuthorization) return false;
  try {
    const res = await plugin.requestAuthorization({ read: ['steps'] });
    return Array.isArray(res?.readAuthorized) && res.readAuthorized.includes('steps');
  } catch {
    return false;
  }
}

export function toLocalDateKey(isoOrDate: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate;
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function toLocalDayStartIso(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return `${dateKey}T00:00:00.000Z`;
  const [, y, m, d] = match;
  return new Date(Number(y), Number(m) - 1, Number(d), 0, 0, 0, 0).toISOString();
}

export function toLocalDayEndIso(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return `${dateKey}T23:59:59.999Z`;
  const [, y, m, d] = match;
  return new Date(Number(y), Number(m) - 1, Number(d), 23, 59, 59, 999).toISOString();
}

export async function fetchDailySteps(
  startDate: string,
  endDate: string
): Promise<Record<string, number>> {
  const plugin = getHealthPlugin();
  if (!plugin) return {};

  const startIso = toLocalDayStartIso(startDate);
  const endIso = toLocalDayEndIso(endDate);
  const totals: Record<string, number> = {};

  try {
    if (plugin.queryAggregated) {
      const res = await plugin.queryAggregated({
        dataType: 'steps',
        startDate: startIso,
        endDate: endIso,
        bucket: 'day',
        aggregation: 'sum',
      });
      const samples = res?.samples ?? [];
      for (const sample of samples) {
        if (!sample.startDate || typeof sample.value !== 'number' || !Number.isFinite(sample.value)) {
          continue;
        }
        const key = toLocalDateKey(sample.startDate);
        if (!key || key < startDate || key > endDate) continue;
        const dailyVal = Math.round(Math.max(0, sample.value));
        totals[key] = Math.max(totals[key] ?? 0, dailyVal);
      }
      return totals;
    }

    if (plugin.readSamples) {
      const res = await plugin.readSamples({
        dataType: 'steps',
        startDate: startIso,
        endDate: endIso,
        limit: 5000,
      });
      const samples = res?.samples ?? [];
      const perDayBySource: Record<string, Record<string, number>> = {};

      for (const sample of samples) {
        if (!sample.startDate || typeof sample.value !== 'number' || !Number.isFinite(sample.value)) {
          continue;
        }
        const key = toLocalDateKey(sample.startDate);
        if (!key || key < startDate || key > endDate) continue;
        const sourceKey =
          (sample.sourceId && sample.sourceId.trim()) ||
          (sample.sourceName && sample.sourceName.trim()) ||
          '__default__';
        if (!perDayBySource[key]) perDayBySource[key] = {};
        perDayBySource[key][sourceKey] =
          (perDayBySource[key][sourceKey] ?? 0) + Math.max(0, sample.value);
      }

      for (const [dayKey, sourceTotals] of Object.entries(perDayBySource)) {
        const bestSourceTotal = Math.max(...Object.values(sourceTotals));
        totals[dayKey] = Math.round(bestSourceTotal);
      }
    }

    return totals;
  } catch {
    return {};
  }
}

export function getLastStepSyncTime(): string | null {
  try {
    return localStorage.getItem(LAST_STEP_SYNC_KEY);
  } catch {
    return null;
  }
}

export function setLastStepSyncTime(iso: string): void {
  try {
    localStorage.setItem(LAST_STEP_SYNC_KEY, iso);
  } catch {
    // ignore storage errors
  }
}

export interface StepSyncResult {
  synced: boolean;
  daysUpdated: number;
  reason?: 'unavailable' | 'no-permission' | 'error';
}

export async function syncStepsRangeIntoStorage(
  storage: StorageAdapter,
  startDate: string,
  endDate: string,
  options: { silent?: boolean } = {}
): Promise<StepSyncResult> {
  const available = await isHealthConnectAvailable();
  if (!available) {
    return { synced: false, daysUpdated: 0, reason: 'unavailable' };
  }

  let permitted = await hasHealthPermissions();
  if (!permitted) {
    if (options.silent) {
      return { synced: false, daysUpdated: 0, reason: 'no-permission' };
    }
    permitted = await requestHealthPermissions();
    if (!permitted) {
      return { synced: false, daysUpdated: 0, reason: 'no-permission' };
    }
  }

  const dailySteps = await fetchDailySteps(startDate, endDate);
  const entries = Object.entries(dailySteps);
  if (entries.length === 0) {
    setLastStepSyncTime(new Date().toISOString());
    return { synced: true, daysUpdated: 0 };
  }

  const existingRatings = await storage.getDayRatingsInRange(startDate, endDate);
  const existingMap = new Map(existingRatings.map((r) => [r.date, r]));
  const now = new Date().toISOString();
  let daysUpdated = 0;

  for (const [date, steps] of entries) {
    const existing = existingMap.get(date) ?? null;
    if (existing && existing.steps === steps && !existing.deletedAt) {
      continue;
    }
    const merged = mergeStepsIntoRating(date, existing, steps, now);
    await storage.saveDayRating(merged);
    daysUpdated += 1;
  }

  setLastStepSyncTime(now);
  return { synced: true, daysUpdated };
}

export function subscribeAppResume(callback: () => void): () => void {
  const handleVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      callback();
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }

  let capRemove: (() => void) | null = null;
  const appPlugin = getCapacitor()?.Plugins?.App;
  if (appPlugin?.addListener) {
    try {
      const handle = appPlugin.addListener('appStateChange', (state) => {
        if (state?.isActive) callback();
      });
      if (handle && typeof (handle as Promise<{ remove: () => Promise<void> }>).then === 'function') {
        (handle as Promise<{ remove: () => Promise<void> }>)
          .then((listener) => {
            capRemove = () => {
              void listener.remove();
            };
          })
          .catch(() => {});
      } else if (handle && typeof (handle as { remove: () => void }).remove === 'function') {
        capRemove = () => (handle as { remove: () => void }).remove();
      }
    } catch {
      // ignore on web
    }
  }

  return () => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
    capRemove?.();
  };
}
