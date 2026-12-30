import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Cloud,
  HardDrive,
  Sparkles,
  Upload,
  Utensils,
} from 'lucide-react';
import { FilledButton, TextButton, TonalButton } from '../../components/m3/Button';
import { Card } from '../../components/m3/Card';
import { SegmentedButton } from '../../components/m3/SegmentedButton';
import { Slider } from '../../components/m3/Slider';
import { DEFAULT_GOAL_CONFIG } from '../../domain/goals';
import type { BackupBundle, GoalConfig, GoalMode } from '../../domain/types';
import { triggerSuccess } from '../../native/feedback';
import { useStorage, useSyncController } from '../../storage/StorageContext';
import type { StorageMode } from '../../storage/setupPrefs';
import { CalorieCalculatorSheet } from '../goals/CalorieCalculatorSheet';
import './onboarding.css';

export interface OnboardingWizardProps {
  onComplete: () => void;
}

type WizardStep = 'storage' | 'goals';

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({ onComplete }) => {
  const storage = useStorage();
  const { isDriveConfigured, connectDrive, syncNow, updateSetupPrefs } = useSyncController();

  const [step, setStep] = useState<WizardStep>('storage');
  const [chosenMode, setChosenMode] = useState<StorageMode>('offline');
  const [syncPhotos, setSyncPhotos] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Step 2 goal state
  const [goalMode, setGoalMode] = useState<GoalMode>(DEFAULT_GOAL_CONFIG.defaultCalorieGoal.mode);
  const [targetCalories, setTargetCalories] = useState<number>(
    DEFAULT_GOAL_CONFIG.defaultCalorieGoal.targetCalories
  );
  const [targetProtein, setTargetProtein] = useState<number>(
    DEFAULT_GOAL_CONFIG.defaultProteinGoal.targetProtein
  );
  const [calcOpen, setCalcOpen] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleConnectDrive = async () => {
    setDriveError(null);
    setImportError(null);
    setBusy(true);
    try {
      const outcome = await connectDrive({ syncPhotos });
      if (outcome === 'restored') {
        updateSetupPrefs({
          setupComplete: true,
          storageMode: 'drive',
          syncPhotos,
        });
        triggerSuccess();
        onComplete();
        return;
      }
      setChosenMode('drive');
      setStep('goals');
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Could not connect to Google Drive. Check your connection and try again.';
      setDriveError(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleStartOffline = () => {
    setDriveError(null);
    setImportError(null);
    setChosenMode('offline');
    setStep('goals');
  };

  const handleImportFile = async (file: File) => {
    setImportError(null);
    setDriveError(null);
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupBundle;
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.meals)) {
        setImportError('Invalid backup file format. Please select a valid Daily Tracker .json backup.');
        return;
      }
      await storage.importAll(parsed, 'replace');
      updateSetupPrefs({
        setupComplete: true,
        storageMode: 'offline',
      });
      triggerSuccess();
      onComplete();
    } catch {
      setImportError('Could not read that JSON file. Please check the file and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleFinishGoals = async () => {
    setBusy(true);
    try {
      const existing = await storage.getGoalConfig();
      const nextConfig: GoalConfig = {
        ...existing,
        defaultCalorieGoal: {
          targetCalories,
          mode: goalMode,
        },
        defaultProteinGoal: {
          targetProtein,
        },
        updatedAt: new Date().toISOString(),
      };
      await storage.saveGoalConfig(nextConfig);
      updateSetupPrefs({
        setupComplete: true,
        storageMode: chosenMode,
        syncPhotos,
      });
      if (chosenMode === 'drive') {
        try {
          await syncNow();
        } catch {
          // Local data is saved; background sync will retry when online
        }
      }
      triggerSuccess();
      onComplete();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="onboarding-screen">
      <div className="onboarding-progress" aria-label="Setup progress">
        <span className={`onboarding-dot ${step === 'storage' ? 'active' : ''}`} />
        <span className={`onboarding-dot ${step === 'goals' ? 'active' : ''}`} />
      </div>

      {step === 'storage' ? (
        <div key="storage" className="onboarding-step">
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div className="onboarding-hero-badge">
              <Utensils size={28} />
            </div>
            <h1 className="md-headline-medium" style={{ margin: '0 0 8px' }}>
              Welcome to Daily Tracker
            </h1>
            <p
              className="md-body-medium"
              style={{ margin: 0, color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Choose how you&apos;d like to store your food, protein, and daily mood logs. You can change this anytime in Settings.
            </p>
          </div>

          {/* Option 1: Google Drive Sync */}
          <Card variant="filled" padding={20} style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <Cloud size={22} style={{ color: 'var(--md-sys-color-primary)' }} />
              <h2 className="md-title-medium" style={{ margin: 0 }}>
                Sync with Google Drive
              </h2>
            </div>
            <p
              className="md-body-medium"
              style={{ margin: '0 0 12px', color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Free, private sync across your devices using a hidden app folder in your own Google Drive. If you already have data there, we&apos;ll restore it automatically.
            </p>

            <label className="onboarding-toggle-row">
              <div>
                <div className="md-body-large">Sync meal photos too</div>
                <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                  Turn off to sync text &amp; numbers only
                </div>
              </div>
              <input
                type="checkbox"
                aria-label="Sync meal photos too"
                checked={syncPhotos}
                onChange={(e) => setSyncPhotos(e.target.checked)}
                disabled={!isDriveConfigured || busy}
                style={{ width: 22, height: 22, accentColor: 'var(--md-sys-color-primary)' }}
              />
            </label>

            <div style={{ marginTop: 10 }}>
              <FilledButton
                type="button"
                fullWidth
                icon={<Cloud size={18} />}
                disabled={!isDriveConfigured || busy}
                onClick={() => void handleConnectDrive()}
              >
                {busy ? 'Connecting…' : 'Connect with Google Drive'}
              </FilledButton>
            </div>

            {!isDriveConfigured && (
              <div className="onboarding-note md-label-medium">
                Google Drive sync isn&apos;t configured in this build yet — add{' '}
                <code>VITE_GOOGLE_CLIENT_ID</code> to enable.
              </div>
            )}

            {driveError && (
              <div className="onboarding-error-banner" role="alert">
                <span className="md-body-medium">{driveError}</span>
                <div>
                  <TonalButton type="button" onClick={handleStartOffline}>
                    Use offline instead
                  </TonalButton>
                </div>
              </div>
            )}
          </Card>

          {/* Option 2: Use Offline */}
          <Card variant="outlined" padding={20}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <HardDrive size={22} style={{ color: 'var(--md-sys-color-secondary)' }} />
              <h2 className="md-title-medium" style={{ margin: 0 }}>
                Use Offline
              </h2>
            </div>
            <p
              className="md-body-medium"
              style={{ margin: '0 0 16px', color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Keep everything strictly on this device with manual JSON backups. No account needed.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <TonalButton
                type="button"
                fullWidth
                disabled={busy}
                onClick={handleStartOffline}
              >
                Start from scratch
              </TonalButton>
              <TextButton
                type="button"
                fullWidth
                icon={<Upload size={16} />}
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                Import backup (.json)
              </TextButton>
              <input
                ref={fileInputRef}
                type="file"
                aria-label="Import backup file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportFile(f);
                  e.target.value = '';
                }}
              />
            </div>

            {importError && (
              <div className="onboarding-error-banner" role="alert">
                <span className="md-body-medium">{importError}</span>
              </div>
            )}
          </Card>
        </div>
      ) : (
        <div key="goals" className="onboarding-step">
          <div style={{ marginBottom: 14 }}>
            <TextButton
              type="button"
              icon={<ArrowLeft size={16} />}
              onClick={() => setStep('storage')}
            >
              Back
            </TextButton>
          </div>

          <div style={{ marginBottom: 20 }}>
            <h1 className="md-headline-medium" style={{ margin: '0 0 8px' }}>
              Set your daily goals
            </h1>
            <p
              className="md-body-medium"
              style={{ margin: 0, color: 'var(--md-sys-color-on-surface-variant)' }}
            >
              Pick your starting calorie and protein targets directly, or use the optional calculator for an estimate.
            </p>
          </div>

          <Card variant="filled" padding={20} style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <span className="md-title-medium">Goal Mode</span>
                <SegmentedButton<GoalMode>
                  ariaLabel="Goal mode"
                  value={goalMode}
                  onChange={setGoalMode}
                  options={[
                    { value: 'cut', label: 'Cut' },
                    { value: 'bulk', label: 'Bulk' },
                  ]}
                />
              </div>

              <Slider
                label="Daily Calories"
                value={targetCalories}
                min={1000}
                max={4500}
                step={50}
                unit="kcal"
                onChange={setTargetCalories}
              />

              <Slider
                label="Daily Protein"
                value={targetProtein}
                min={40}
                max={300}
                step={5}
                unit="g"
                onChange={setTargetProtein}
              />
            </div>
          </Card>

          {/* Optional Calculator Trigger */}
          <Card variant="outlined" padding={16} style={{ marginBottom: 20 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: '1 1 180px', minWidth: 0 }}>
                <div className="md-label-large">Not sure where to start?</div>
                <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                  Estimate maintenance &amp; {goalMode} targets (optional)
                </div>
              </div>
              <TonalButton
                type="button"
                icon={<Calculator size={16} />}
                style={{ whiteSpace: 'nowrap', padding: '0 18px', flexShrink: 0 }}
                onClick={() => setCalcOpen(true)}
              >
                Calculate for me
              </TonalButton>
            </div>
          </Card>

          <FilledButton
            type="button"
            fullWidth
            icon={<Sparkles size={18} />}
            disabled={busy}
            onClick={() => void handleFinishGoals()}
          >
            {busy ? 'Saving…' : 'Start tracking'}
          </FilledButton>

          <CalorieCalculatorSheet
            open={calcOpen}
            initialMode={goalMode}
            onClose={() => setCalcOpen(false)}
            onApply={(kcal, protein, appliedMode) => {
              setTargetCalories(kcal);
              setTargetProtein(protein);
              setGoalMode(appliedMode);
            }}
          />
        </div>
      )}
    </div>
  );
};
