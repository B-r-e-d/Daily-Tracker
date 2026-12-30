import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearCachedAccessToken,
  getCachedAccessToken,
  isGoogleDriveConfigured,
  requestGoogleAccessToken,
  revokeGoogleAccessToken,
} from './googleAuth';
import { AuthExpiredError, GoogleDriveClient } from './googleDriveClient';
import { IndexedDbAdapter } from './IndexedDbAdapter';
import {
  loadSetupPrefs,
  resetSetupPrefs,
  saveSetupPrefs,
  type SetupPrefs,
} from './setupPrefs';
import type { StorageAdapter } from './StorageAdapter';
import { SyncingStorageAdapter, type SyncState } from './SyncingStorageAdapter';

export interface SyncController {
  syncState: SyncState;
  setupPrefs: SetupPrefs;
  isDriveConfigured: boolean;
  connectDrive: (opts?: { syncPhotos?: boolean }) => Promise<'restored' | 'empty' | 'synced' | 'skipped'>;
  disconnectDrive: () => Promise<void>;
  syncNow: () => Promise<'restored' | 'empty' | 'synced' | 'skipped'>;
  setSyncPhotos: (enabled: boolean) => void;
  updateSetupPrefs: (patch: Partial<SetupPrefs>) => void;
  resetSetup: () => void;
}

const StorageContext = createContext<StorageAdapter | null>(null);
const SyncContext = createContext<SyncController | null>(null);

export const StorageProvider: React.FC<{
  adapter?: StorageAdapter;
  syncController?: SyncController;
  children: React.ReactNode;
}> = ({ adapter, syncController, children }) => {
  const [setupPrefs, setSetupPrefs] = useState<SetupPrefs>(() => loadSetupPrefs());

  const defaultSyncAdapter = useMemo(() => {
    if (adapter) return null;
    const local = new IndexedDbAdapter();
    const drive = new GoogleDriveClient(async () => {
      const cached = getCachedAccessToken();
      if (cached) return cached;
      try {
        const res = await requestGoogleAccessToken(false);
        return res.accessToken;
      } catch {
        throw new AuthExpiredError();
      }
    });
    const prefs = loadSetupPrefs();
    return new SyncingStorageAdapter(
      local,
      drive,
      {
        enabled: prefs.storageMode === 'drive',
        syncPhotos: prefs.syncPhotos,
      },
      prefs.lastSyncedAt
    );
  }, [adapter]);

  const activeAdapter = adapter ?? defaultSyncAdapter!;

  const [syncState, setSyncState] = useState<SyncState>(() =>
    defaultSyncAdapter
      ? defaultSyncAdapter.getSyncState()
      : { status: 'offline', lastSyncedAt: setupPrefs.lastSyncedAt }
  );

  useEffect(() => {
    if (!defaultSyncAdapter) return;
    return defaultSyncAdapter.subscribeSyncState((next) => {
      setSyncState(next);
      if (next.lastSyncedAt) {
        setSetupPrefs((prev) => {
          if (prev.lastSyncedAt === next.lastSyncedAt) return prev;
          const updated = { ...prev, lastSyncedAt: next.lastSyncedAt };
          saveSetupPrefs(updated);
          return updated;
        });
      }
    });
  }, [defaultSyncAdapter]);

  // Trigger sync on online / tab focus when Drive mode is active
  useEffect(() => {
    if (!defaultSyncAdapter || setupPrefs.storageMode !== 'drive' || !setupPrefs.setupComplete) {
      return;
    }

    const onOnline = () => {
      void defaultSyncAdapter.syncNow();
    };
    let lastVisSync = 0;
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastVisSync > 30_000) {
        lastVisSync = Date.now();
        void defaultSyncAdapter.syncNow();
      }
    };

    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);

    // Best-effort initial sync if token is already cached
    if (getCachedAccessToken()) {
      void defaultSyncAdapter.syncNow();
    }

    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [defaultSyncAdapter, setupPrefs.storageMode, setupPrefs.setupComplete]);

  const updateSetupPrefs = useCallback(
    (patch: Partial<SetupPrefs>) => {
      setSetupPrefs((prev) => {
        const next = { ...prev, ...patch };
        saveSetupPrefs(next);
        defaultSyncAdapter?.setConfig({
          enabled: next.storageMode === 'drive',
          syncPhotos: next.syncPhotos,
        });
        return next;
      });
    },
    [defaultSyncAdapter]
  );

  const connectDrive = useCallback(
    async (opts?: { syncPhotos?: boolean }) => {
      await requestGoogleAccessToken(true);
      const nextSyncPhotos = opts?.syncPhotos ?? setupPrefs.syncPhotos;
      updateSetupPrefs({ storageMode: 'drive', syncPhotos: nextSyncPhotos });
      if (!defaultSyncAdapter) return 'skipped' as const;
      defaultSyncAdapter.setConfig({ enabled: true, syncPhotos: nextSyncPhotos });
      return defaultSyncAdapter.syncNow();
    },
    [defaultSyncAdapter, setupPrefs.syncPhotos, updateSetupPrefs]
  );

  const disconnectDrive = useCallback(async () => {
    const token = getCachedAccessToken();
    if (token) {
      await revokeGoogleAccessToken(token);
    } else {
      clearCachedAccessToken();
    }
    updateSetupPrefs({ storageMode: 'offline', googleUserEmail: undefined });
  }, [updateSetupPrefs]);

  const syncNow = useCallback(async () => {
    if (!defaultSyncAdapter) return 'skipped' as const;
    if (!getCachedAccessToken()) {
      await requestGoogleAccessToken(true);
    }
    return defaultSyncAdapter.syncNow();
  }, [defaultSyncAdapter]);

  const setSyncPhotos = useCallback(
    (enabled: boolean) => {
      updateSetupPrefs({ syncPhotos: enabled });
    },
    [updateSetupPrefs]
  );

  const resetSetup = useCallback(() => {
    clearCachedAccessToken();
    resetSetupPrefs();
    const fresh = loadSetupPrefs();
    setSetupPrefs(fresh);
    defaultSyncAdapter?.setConfig({ enabled: false, syncPhotos: fresh.syncPhotos });
  }, [defaultSyncAdapter]);

  const controllerValue = useMemo<SyncController>(
    () =>
      syncController ?? {
        syncState,
        setupPrefs,
        isDriveConfigured: isGoogleDriveConfigured(),
        connectDrive,
        disconnectDrive,
        syncNow,
        setSyncPhotos,
        updateSetupPrefs,
        resetSetup,
      },
    [
      syncController,
      syncState,
      setupPrefs,
      connectDrive,
      disconnectDrive,
      syncNow,
      setSyncPhotos,
      updateSetupPrefs,
      resetSetup,
    ]
  );

  return (
    <StorageContext.Provider value={activeAdapter}>
      <SyncContext.Provider value={controllerValue}>{children}</SyncContext.Provider>
    </StorageContext.Provider>
  );
};

export function useStorage(): StorageAdapter {
  const ctx = useContext(StorageContext);
  if (!ctx) {
    throw new Error('useStorage must be used inside a StorageProvider');
  }
  return ctx;
}

export function useSyncController(): SyncController {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    throw new Error('useSyncController must be used inside a StorageProvider');
  }
  return ctx;
}
