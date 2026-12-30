export type StorageMode = 'drive' | 'offline';

export interface SetupPrefs {
  setupComplete: boolean;
  storageMode: StorageMode;
  syncPhotos: boolean;
  lastSyncedAt: string | null;
  googleUserEmail?: string;
}

export const SETUP_PREFS_KEY = 'daily-tracker-setup-v1';

export const DEFAULT_SETUP_PREFS: SetupPrefs = {
  setupComplete: false,
  storageMode: 'offline',
  syncPhotos: true,
  lastSyncedAt: null,
};

export function loadSetupPrefs(): SetupPrefs {
  try {
    const raw = localStorage.getItem(SETUP_PREFS_KEY);
    if (!raw) return { ...DEFAULT_SETUP_PREFS };
    const parsed = JSON.parse(raw) as Partial<SetupPrefs>;
    return {
      setupComplete: Boolean(parsed.setupComplete),
      storageMode: parsed.storageMode === 'drive' ? 'drive' : 'offline',
      syncPhotos: typeof parsed.syncPhotos === 'boolean' ? parsed.syncPhotos : true,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      googleUserEmail: typeof parsed.googleUserEmail === 'string' ? parsed.googleUserEmail : undefined,
    };
  } catch {
    return { ...DEFAULT_SETUP_PREFS };
  }
}

export function saveSetupPrefs(prefs: SetupPrefs): void {
  try {
    localStorage.setItem(SETUP_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota issues
  }
}

export function resetSetupPrefs(): void {
  try {
    localStorage.removeItem(SETUP_PREFS_KEY);
  } catch {
    // ignore
  }
}
