import React, { useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Database,
  Download,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  Unlink,
  Upload,
} from 'lucide-react';
import { Card } from '../../components/m3/Card';
import { FilledButton, TextButton, TonalButton } from '../../components/m3/Button';
import { Dialog } from '../../components/m3/Dialog';
import { shiftDateKey, todayKey } from '../../domain/dateUtils';
import type { BackupBundle, MealSlot } from '../../domain/types';
import {
  shareNativeBackupFile,
  writeNativeBackupFile,
  type NativeExportResult,
} from '../../native/backupExport';
import { triggerSuccess } from '../../native/feedback';
import { useStorage, useSyncController } from '../../storage/StorageContext';
import type { SyncStatus } from '../../storage/SyncingStorageAdapter';

interface BackupSectionProps {
  onDataChanged: () => void;
}

function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

function getStatusBadge(
  storageMode: 'drive' | 'offline',
  status: SyncStatus
): { label: string; bg: string; fg: string } {
  if (storageMode !== 'drive') {
    return {
      label: 'Offline',
      bg: 'var(--md-sys-color-surface-container-highest)',
      fg: 'var(--md-sys-color-on-surface-variant)',
    };
  }
  switch (status) {
    case 'synced':
      return {
        label: 'Synced',
        bg: 'var(--semantic-green-soft, var(--md-sys-color-primary-container))',
        fg: 'var(--semantic-green-on, var(--md-sys-color-on-primary-container))',
      };
    case 'syncing':
      return {
        label: 'Syncing…',
        bg: 'var(--md-sys-color-secondary-container)',
        fg: 'var(--md-sys-color-on-secondary-container)',
      };
    case 'reconnect_needed':
      return {
        label: 'Reconnect needed',
        bg: 'var(--semantic-amber-soft, var(--md-sys-color-tertiary-container))',
        fg: 'var(--semantic-amber-on, var(--md-sys-color-on-tertiary-container))',
      };
    case 'error':
      return {
        label: 'Sync error',
        bg: 'var(--md-sys-color-error-container, rgba(186, 26, 26, 0.12))',
        fg: 'var(--md-sys-color-error)',
      };
    default:
      return {
        label: 'Offline / Pending',
        bg: 'var(--md-sys-color-surface-container-highest)',
        fg: 'var(--md-sys-color-on-surface-variant)',
      };
  }
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return 'Not synced yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Not synced yet';
  return `Last synced: ${date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })}`;
}

export const BackupSection: React.FC<BackupSectionProps> = ({ onDataChanged }) => {
  const storage = useStorage();
  const {
    syncState,
    setupPrefs,
    isDriveConfigured,
    connectDrive,
    disconnectDrive,
    syncNow,
    setSyncPhotos,
    resetSetup,
  } = useSyncController();

  const [includePhotos, setIncludePhotos] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [lastExport, setLastExport] = useState<NativeExportResult | null>(null);
  const [driveMsg, setDriveMsg] = useState<string | null>(null);
  const [driveBusy, setDriveBusy] = useState(false);
  const [pendingImport, setPendingImport] = useState<BackupBundle | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const isDriveConnected = setupPrefs.storageMode === 'drive';
  const badge = getStatusBadge(setupPrefs.storageMode, syncState.status);

  const handleConnectDrive = async () => {
    setDriveMsg(null);
    setDriveBusy(true);
    try {
      const outcome = await connectDrive({ syncPhotos: setupPrefs.syncPhotos });
      if (outcome === 'restored') {
        setDriveMsg('Connected and restored your existing Google Drive data.');
        onDataChanged();
      } else {
        setDriveMsg('Connected to Google Drive.');
      }
    } catch (err) {
      setDriveMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Could not connect to Google Drive.'
      );
    } finally {
      setDriveBusy(false);
    }
  };

  const handleManualSync = async () => {
    setDriveMsg(null);
    setDriveBusy(true);
    try {
      const outcome = await syncNow();
      if (outcome === 'restored' || outcome === 'synced') {
        setDriveMsg('Synced with Google Drive.');
        onDataChanged();
      } else if (outcome === 'empty') {
        setDriveMsg('Google Drive is up to date.');
      }
    } catch (err) {
      setDriveMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Sync failed. Your local data is safe.'
      );
    } finally {
      setDriveBusy(false);
    }
  };

  const handleDisconnectDrive = async () => {
    setDriveMsg(null);
    setDriveBusy(true);
    try {
      await disconnectDrive();
      setDriveMsg('Disconnected from Google Drive. Your local data remains intact.');
    } finally {
      setDriveBusy(false);
    }
  };

  const handleExport = async () => {
    setStatusMsg(null);
    setExportError(null);
    setExportBusy(true);
    try {
      const bundle = await storage.exportAll(includePhotos);
      const json = JSON.stringify(bundle, null, 2);
      const filename = `daily-tracker-backup-${todayKey()}.json`;
      const summary = `Exported ${bundle.meals.length} meals & ${bundle.dayRatings.length} ratings${includePhotos ? ` (+${bundle.photos?.length ?? 0} photos)` : ''}.`;

      if (Capacitor.isNativePlatform()) {
        const saved = await writeNativeBackupFile(filename, json);
        setLastExport(saved);
        setStatusMsg(summary);
        triggerSuccess();
        try {
          await shareNativeBackupFile(saved);
        } catch (shareErr) {
          setExportError(
            shareErr instanceof Error && shareErr.message
              ? `Backup saved, but could not open Share sheet: ${shareErr.message}`
              : 'Backup saved, but could not open the Share sheet. Tap "Share / Save to…" below to retry.'
          );
        }
        return;
      }

      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(summary);
      triggerSuccess();
    } catch (err) {
      setExportError(
        err instanceof Error && err.message
          ? `Export failed: ${err.message}`
          : 'Could not export backup file. Please check storage permissions and try again.'
      );
    } finally {
      setExportBusy(false);
    }
  };

  const handleShareLastExport = async () => {
    if (!lastExport) return;
    setExportError(null);
    try {
      await shareNativeBackupFile(lastExport);
    } catch (err) {
      setExportError(
        err instanceof Error && err.message
          ? `Could not share backup: ${err.message}`
          : 'Could not open Share sheet for this backup file.'
      );
    }
  };

  const handleFilePick = async (file: File) => {
    setExportError(null);
    try {
      const text = await readFileAsText(file);
      const parsed = JSON.parse(text) as BackupBundle;
      if (parsed.version !== 1 || !Array.isArray(parsed.meals)) {
        setExportError('Invalid backup file format.');
        return;
      }
      setPendingImport(parsed);
    } catch {
      setExportError('Could not read JSON backup file.');
    }
  };

  const runImport = async (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    await storage.importAll(pendingImport, mode);
    setPendingImport(null);
    setExportError(null);
    setStatusMsg(`Backup imported (${mode} mode).`);
    triggerSuccess();
    onDataChanged();
  };

  const handleClear = async () => {
    await storage.clearAll();
    setConfirmClear(false);
    resetSetup();
    setLastExport(null);
    setExportError(null);
    setStatusMsg('All local data cleared.');
    onDataChanged();
  };

  const handleSeedDemo = async () => {
    const today = todayKey();
    const sampleMeals: Array<[MealSlot, string, number, number]> = [
      ['breakfast', 'Greek Yogurt & Oats', 460, 38],
      ['lunch', 'Grilled Chicken Rice Bowl', 680, 56],
      ['dinner', 'Salmon, Potatoes & Greens', 720, 48],
      ['extra', 'Whey Shake & Banana', 240, 26],
    ];
    const sampleNotes = [
      'Great sleep, crushed morning lifts and hit protein easily.',
      'Busy workday, grabbed a quick shake between meetings.',
      'Felt super focused and steady energy all afternoon.',
      'Dinner ran a bit late, slightly over calories but solid protein.',
      'Rest day walk and meal prep for the week.',
    ];

    for (let offset = 20; offset >= 0; offset--) {
      const date = shiftDateKey(today, -offset);
      const jitter = ((offset * 37) % 5) - 2;
      for (let i = 0; i < sampleMeals.length; i++) {
        const [slot, label, baseCal, baseProt] = sampleMeals[i];
        if (offset % 6 === 0 && slot === 'extra') continue;
        await storage.saveMeal({
          id: `demo_${date}_${slot}`,
          date,
          slot,
          label,
          calories: Math.max(100, baseCal + jitter * 45),
          protein: Math.max(10, baseProt + jitter * 3),
          createdAt: `${date}T0${8 + i * 3}:00:00.000Z`,
          updatedAt: new Date().toISOString(),
        });
      }
      const score = Math.min(10, Math.max(4, 8 - (offset % 5 === 0 ? 3 : 0) + (offset % 3 === 0 ? 1 : 0)));
      await storage.saveDayRating({
        date,
        score,
        note: sampleNotes[offset % sampleNotes.length],
        updatedAt: new Date().toISOString(),
      });
    }
    setStatusMsg('Loaded 21 days of sample food & mood logs.');
    onDataChanged();
  };

  return (
    <>
      {/* Google Drive Sync Card */}
      <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isDriveConnected ? (
              <Cloud size={18} style={{ color: 'var(--md-sys-color-primary)' }} />
            ) : (
              <CloudOff size={18} style={{ color: 'var(--md-sys-color-on-surface-variant)' }} />
            )}
            <h3 className="md-title-medium" style={{ margin: 0 }}>
              Google Drive Sync
            </h3>
          </div>

          <span
            className="md-label-medium"
            style={{
              padding: '4px 10px',
              borderRadius: 'var(--md-sys-shape-corner-full)',
              backgroundColor: badge.bg,
              color: badge.fg,
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            {badge.label}
          </span>
        </div>

        <div
          className="md-label-medium"
          style={{ color: 'var(--md-sys-color-on-surface-variant)', marginBottom: 12 }}
        >
          {isDriveConnected
            ? formatSyncTime(syncState.lastSyncedAt ?? setupPrefs.lastSyncedAt)
            : 'Local-only storage active. Connect Google Drive to sync across devices.'}
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: 48,
            marginBottom: 12,
            cursor: 'pointer',
          }}
        >
          <div>
            <div className="md-body-medium">Sync meal photos</div>
            <div className="md-label-small" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              Turn off to sync text &amp; numbers only
            </div>
          </div>
          <input
            type="checkbox"
            aria-label="Sync meal photos"
            checked={setupPrefs.syncPhotos}
            onChange={(e) => setSyncPhotos(e.target.checked)}
            disabled={!isDriveConfigured && !isDriveConnected}
            style={{ width: 20, height: 20, accentColor: 'var(--md-sys-color-primary)' }}
          />
        </label>

        {isDriveConnected ? (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <FilledButton
              type="button"
              icon={<RefreshCw size={16} />}
              disabled={driveBusy || syncState.status === 'syncing'}
              onClick={() => void handleManualSync()}
            >
              {syncState.status === 'reconnect_needed' ? 'Reconnect & Sync' : 'Sync now'}
            </FilledButton>
            <TextButton
              type="button"
              icon={<Unlink size={16} />}
              disabled={driveBusy}
              onClick={() => void handleDisconnectDrive()}
            >
              Disconnect
            </TextButton>
          </div>
        ) : (
          <div>
            <FilledButton
              type="button"
              icon={<Cloud size={16} />}
              disabled={!isDriveConfigured || driveBusy}
              onClick={() => void handleConnectDrive()}
            >
              {driveBusy ? 'Connecting…' : 'Connect with Google Drive'}
            </FilledButton>
            {!isDriveConfigured && (
              <div
                className="md-label-medium"
                style={{
                  marginTop: 10,
                  padding: '8px 12px',
                  borderRadius: 12,
                  backgroundColor: 'var(--md-sys-color-surface-container-low)',
                  color: 'var(--md-sys-color-on-surface-variant)',
                }}
              >
                Google Drive sync isn&apos;t configured in this build yet — add{' '}
                <code>VITE_GOOGLE_CLIENT_ID</code> to enable.
              </div>
            )}
          </div>
        )}

        {(driveMsg || syncState.errorMessage) && (
          <div
            className="md-label-medium"
            style={{
              marginTop: 12,
              padding: '8px 12px',
              borderRadius: 12,
              backgroundColor: 'var(--md-sys-color-surface-container-low)',
              color: syncState.status === 'error' ? 'var(--md-sys-color-error)' : 'var(--md-sys-color-primary)',
            }}
          >
            {driveMsg ?? syncState.errorMessage}
          </div>
        )}
      </Card>

      {/* Manual JSON Backup & Data */}
      <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <Database size={18} style={{ color: 'var(--md-sys-color-primary)' }} />
          <h3 className="md-title-medium" style={{ margin: 0 }}>
            Backup & Data
          </h3>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: 44,
            marginBottom: 12,
            cursor: 'pointer',
          }}
        >
          <span className="md-body-medium">Include meal photos in export</span>
          <input
            type="checkbox"
            checked={includePhotos}
            onChange={(e) => setIncludePhotos(e.target.checked)}
            style={{ width: 20, height: 20, accentColor: 'var(--md-sys-color-primary)' }}
          />
        </label>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <FilledButton
            type="button"
            icon={<Download size={16} />}
            disabled={exportBusy}
            onClick={() => void handleExport()}
          >
            {exportBusy ? 'Exporting…' : 'Export Backup (.json)'}
          </FilledButton>
          <TonalButton type="button" icon={<Upload size={16} />} onClick={() => fileRef.current?.click()}>
            Import Backup
          </TonalButton>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFilePick(f);
              e.target.value = '';
            }}
          />
        </div>

        {/* Native Export Success Banner with Share / Save button */}
        {lastExport && (
          <div
            role="status"
            style={{
              marginTop: 14,
              padding: '12px 14px',
              borderRadius: 14,
              border: '1px solid var(--md-sys-color-outline-variant)',
              backgroundColor: 'var(--md-sys-color-surface-container-low)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <CheckCircle2
                size={18}
                style={{ color: 'var(--semantic-green-strong)', flexShrink: 0, marginTop: 1 }}
              />
              <div style={{ minWidth: 0 }}>
                <div className="md-label-large" style={{ fontWeight: 600 }}>
                  Backup saved
                </div>
                <div
                  className="md-label-medium"
                  style={{
                    color: 'var(--md-sys-color-on-surface-variant)',
                    wordBreak: 'break-all',
                    marginTop: 2,
                  }}
                >
                  {lastExport.displayPath}
                </div>
              </div>
            </div>
            <div>
              <FilledButton
                type="button"
                icon={<Share2 size={16} />}
                onClick={() => void handleShareLastExport()}
                style={{ minHeight: 40, padding: '0 16px' }}
              >
                Share / Save to…
              </FilledButton>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
          <TonalButton type="button" icon={<Sparkles size={16} />} onClick={handleSeedDemo}>
            Load 21-Day Demo Data
          </TonalButton>
          <TextButton
            type="button"
            icon={<Trash2 size={16} />}
            style={{ color: 'var(--md-sys-color-error)' }}
            onClick={() => setConfirmClear(true)}
          >
            Clear Local Data
          </TextButton>
        </div>

        {statusMsg && (
          <div
            className="md-label-medium"
            style={{
              marginTop: 12,
              padding: '8px 12px',
              borderRadius: 12,
              backgroundColor: 'var(--md-sys-color-surface-container-low)',
              color: 'var(--md-sys-color-primary)',
            }}
          >
            {statusMsg}
          </div>
        )}

        {exportError && (
          <div
            role="alert"
            className="md-label-medium"
            style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 12,
              backgroundColor: 'var(--md-sys-color-error-container, rgba(186, 26, 26, 0.12))',
              color: 'var(--md-sys-color-error)',
            }}
          >
            {exportError}
          </div>
        )}
      </Card>

      {/* Import Mode Dialog */}
      <Dialog
        open={Boolean(pendingImport)}
        title="Import Backup"
        onClose={() => setPendingImport(null)}
        actions={
          <>
            <TextButton onClick={() => setPendingImport(null)}>Cancel</TextButton>
            <TonalButton onClick={() => runImport('merge')}>Merge</TonalButton>
            <FilledButton onClick={() => runImport('replace')}>Replace</FilledButton>
          </>
        }
      >
        Found {pendingImport?.meals.length ?? 0} meals and {pendingImport?.dayRatings.length ?? 0} day
        ratings. Merge keeps newer local records; Replace overwrites all local data.
      </Dialog>

      {/* Clear Data Confirmation Dialog */}
      <Dialog
        open={confirmClear}
        title="Clear all local data?"
        onClose={() => setConfirmClear(false)}
        actions={
          <>
            <TextButton onClick={() => setConfirmClear(false)}>Cancel</TextButton>
            <FilledButton
              style={{ backgroundColor: 'var(--md-sys-color-error)', color: 'var(--md-sys-color-on-error)' }}
              onClick={handleClear}
            >
              Clear Data
            </FilledButton>
          </>
        }
      >
        This permanently removes all meals, photos, ratings, and goal splits stored in this browser and returns you to the initial setup wizard. Export a backup first if you want to keep your history.
      </Dialog>
    </>
  );
};
