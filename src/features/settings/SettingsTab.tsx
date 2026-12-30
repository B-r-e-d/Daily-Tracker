import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Footprints,
  Plus,
  RefreshCw,
  Target,
  Trash2,
  Vibrate,
  Volume2,
} from 'lucide-react';
import { Card } from '../../components/m3/Card';
import { TonalButton } from '../../components/m3/Button';
import { SegmentedButton } from '../../components/m3/SegmentedButton';
import { shiftDateKey, todayKey } from '../../domain/dateUtils';
import {
  DEFAULT_GOAL_CONFIG,
  DEFAULT_STEP_TARGET,
  findOverlappingSplits,
} from '../../domain/goals';
import type {
  CalorieSplit,
  GoalConfig,
  GoalMode,
  ProteinSplit,
  StepSplit,
} from '../../domain/types';
import {
  loadFeedbackPrefs,
  saveFeedbackPrefs,
  triggerSuccess,
  triggerToggle,
  type FeedbackPreferences,
} from '../../native/feedback';
import {
  getLastStepSyncTime,
  isHealthConnectAvailable,
  syncStepsRangeIntoStorage,
} from '../../native/healthConnect';
import { useStorage } from '../../storage/StorageContext';
import type { ThemePreferences } from '../../theme/m3Theme';
import { CalorieCalculatorSheet } from '../goals/CalorieCalculatorSheet';
import { AppearanceSection } from './AppearanceSection';
import { BackupSection } from './BackupSection';
import { GoalSplitSheet } from './GoalSplitSheet';

interface SettingsTabProps {
  themePrefs: ThemePreferences;
  onThemeChange: (next: ThemePreferences) => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({ themePrefs, onThemeChange }) => {
  const storage = useStorage();
  const [config, setConfig] = useState<GoalConfig>(DEFAULT_GOAL_CONFIG);
  const [feedbackPrefs, setFeedbackPrefs] = useState<FeedbackPreferences>(() =>
    loadFeedbackPrefs()
  );
  const [calcOpen, setCalcOpen] = useState(false);
  const [splitSheet, setSplitSheet] = useState<{
    open: boolean;
    kind: 'calorie' | 'protein' | 'steps';
    editingCal?: CalorieSplit | null;
    editingProt?: ProteinSplit | null;
    editingStep?: StepSplit | null;
  }>({ open: false, kind: 'calorie' });

  const [hcAvailable, setHcAvailable] = useState(false);
  const [hcSyncing, setHcSyncing] = useState(false);
  const [hcStatus, setHcStatus] = useState<string | null>(null);
  const [lastStepSync, setLastStepSync] = useState<string | null>(() => getLastStepSyncTime());

  const loadConfig = useCallback(async () => {
    const cfg = await storage.getGoalConfig();
    setConfig(cfg);
  }, [storage]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    let active = true;
    void isHealthConnectAvailable().then((ok) => {
      if (active) setHcAvailable(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  const persistConfig = async (next: GoalConfig) => {
    const stamped: GoalConfig = { ...next, updatedAt: new Date().toISOString() };
    setConfig(stamped);
    await storage.saveGoalConfig(stamped);
  };

  const updateFeedback = (patch: Partial<FeedbackPreferences>) => {
    const next = { ...feedbackPrefs, ...patch };
    setFeedbackPrefs(next);
    saveFeedbackPrefs(next);
    triggerToggle();
  };

  const handleHealthConnectSync = async (daysBack: number) => {
    setHcSyncing(true);
    setHcStatus(null);
    try {
      const end = todayKey();
      const start = shiftDateKey(end, -(daysBack - 1));
      const result = await syncStepsRangeIntoStorage(storage, start, end);
      if (!result.synced) {
        setHcStatus(
          result.reason === 'no-permission'
            ? 'Health Connect permission was not granted.'
            : 'Health Connect sync is unavailable on this device.'
        );
        return;
      }
      setLastStepSync(getLastStepSyncTime());
      setHcStatus(
        `Synced ${result.daysUpdated} day${result.daysUpdated === 1 ? '' : 's'} of steps from Health Connect.`
      );
      triggerSuccess();
    } finally {
      setHcSyncing(false);
    }
  };

  const stepSplits = config.stepSplits ?? [];
  const defaultStepTarget = config.defaultStepGoal?.targetSteps ?? DEFAULT_STEP_TARGET;

  const calOverlaps = findOverlappingSplits(config.calorieSplits);
  const protOverlaps = findOverlappingSplits(config.proteinSplits);
  const stepOverlaps = findOverlappingSplits(stepSplits);

  const inputStyle: React.CSSProperties = {
    width: 110,
    minHeight: 44,
    padding: '0 12px',
    borderRadius: 12,
    border: '1px solid var(--md-sys-color-outline)',
    backgroundColor: 'var(--md-sys-color-surface)',
    color: 'var(--md-sys-color-on-surface)',
    fontSize: '0.95rem',
    fontWeight: 600,
    textAlign: 'right',
  };

  return (
    <div className="m3-fade-scale">
      <h1 className="md-headline-small" style={{ margin: '6px 0 16px' }}>
        Settings
      </h1>

      {/* Global Default Goals */}
      <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <Target size={18} style={{ color: 'var(--md-sys-color-primary)' }} />
          <h3 className="md-title-medium" style={{ margin: 0 }}>
            Global Default Goals
          </h3>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span className="md-body-large">Calorie Target (kcal)</span>
            <input
              type="number"
              min={500}
              step={50}
              value={config.defaultCalorieGoal.targetCalories}
              onChange={(e) =>
                void persistConfig({
                  ...config,
                  defaultCalorieGoal: {
                    ...config.defaultCalorieGoal,
                    targetCalories: Math.max(100, Number(e.target.value) || 0),
                  },
                })
              }
              style={inputStyle}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span className="md-body-large">Calorie Mode</span>
            <SegmentedButton<GoalMode>
              ariaLabel="Default calorie mode"
              value={config.defaultCalorieGoal.mode}
              onChange={(mode) =>
                void persistConfig({
                  ...config,
                  defaultCalorieGoal: { ...config.defaultCalorieGoal, mode },
                })
              }
              options={[
                { value: 'cut', label: 'Cut' },
                { value: 'bulk', label: 'Bulk' },
              ]}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span className="md-body-large">Protein Target (g)</span>
            <input
              type="number"
              min={10}
              step={5}
              value={config.defaultProteinGoal.targetProtein}
              onChange={(e) =>
                void persistConfig({
                  ...config,
                  defaultProteinGoal: { targetProtein: Math.max(1, Number(e.target.value) || 0) },
                })
              }
              style={inputStyle}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span className="md-body-large">Daily Step Goal</span>
            <input
              type="number"
              min={500}
              step={500}
              value={defaultStepTarget}
              onChange={(e) =>
                void persistConfig({
                  ...config,
                  defaultStepGoal: { targetSteps: Math.max(500, Number(e.target.value) || 0) },
                })
              }
              style={inputStyle}
            />
          </label>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div className="md-body-large">Tolerance Buffer (%)</div>
              <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Amber zone width in heatmaps
              </div>
            </div>
            <input
              type="number"
              min={0}
              max={50}
              value={config.tolerancePct}
              onChange={(e) =>
                void persistConfig({
                  ...config,
                  tolerancePct: Math.min(50, Math.max(0, Number(e.target.value) || 0)),
                })
              }
              style={inputStyle}
            />
          </div>

          <div style={{ paddingTop: 4 }}>
            <TonalButton
              type="button"
              fullWidth
              icon={<Calculator size={16} />}
              onClick={() => setCalcOpen(true)}
            >
              Open Calorie Calculator
            </TonalButton>
          </div>
        </div>
      </Card>

      {/* Date-Range Goal Splits */}
      <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
        <h3 className="md-title-medium" style={{ margin: '0 0 12px' }}>
          Date-Range Goal Splits
        </h3>

        {/* Calorie Splits */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span className="md-label-large">Calorie Splits</span>
            <TonalButton
              type="button"
              icon={<Plus size={15} />}
              style={{ minHeight: 38, padding: '0 14px' }}
              onClick={() => setSplitSheet({ open: true, kind: 'calorie', editingCal: null })}
            >
              Add Split
            </TonalButton>
          </div>

          {calOverlaps.length > 0 && (
            <div
              className="md-label-medium"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                borderRadius: 12,
                marginBottom: 8,
                backgroundColor: 'var(--semantic-amber-soft)',
                color: 'var(--semantic-amber-on)',
              }}
            >
              <AlertTriangle size={16} />
              Overlapping calorie splits detected — the most recently updated split takes precedence.
            </div>
          )}

          {config.calorieSplits.length === 0 ? (
            <div className="md-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              No calorie splits yet (e.g., Jan–Mar Cut, Apr–Aug Bulk).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {config.calorieSplits.map((s) => (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 14,
                    backgroundColor: 'var(--md-sys-color-surface-container-low)',
                  }}
                >
                  <div>
                    <div className="md-label-large">
                      {s.label ? `${s.label} · ` : ''}
                      {s.targetCalories.toLocaleString()} kcal · {s.mode.toUpperCase()}
                    </div>
                    <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                      {s.startDate} → {s.endDate}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete calorie split"
                    onClick={() =>
                      void persistConfig({
                        ...config,
                        calorieSplits: config.calorieSplits.filter((x) => x.id !== s.id),
                      })
                    }
                    style={{ width: 38, height: 38, borderRadius: 9999, border: 'none', background: 'transparent', color: 'var(--md-sys-color-error)', cursor: 'pointer' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Protein Splits */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span className="md-label-large">Protein Splits</span>
            <TonalButton
              type="button"
              icon={<Plus size={15} />}
              style={{ minHeight: 38, padding: '0 14px' }}
              onClick={() => setSplitSheet({ open: true, kind: 'protein', editingProt: null })}
            >
              Add Split
            </TonalButton>
          </div>

          {protOverlaps.length > 0 && (
            <div
              className="md-label-medium"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                borderRadius: 12,
                marginBottom: 8,
                backgroundColor: 'var(--semantic-amber-soft)',
                color: 'var(--semantic-amber-on)',
              }}
            >
              <AlertTriangle size={16} />
              Overlapping protein splits detected — the most recently updated split takes precedence.
            </div>
          )}

          {config.proteinSplits.length === 0 ? (
            <div className="md-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              No protein splits yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {config.proteinSplits.map((s) => (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 14,
                    backgroundColor: 'var(--md-sys-color-surface-container-low)',
                  }}
                >
                  <div>
                    <div className="md-label-large">
                      {s.label ? `${s.label} · ` : ''}
                      {s.targetProtein}g protein
                    </div>
                    <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                      {s.startDate} → {s.endDate}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete protein split"
                    onClick={() =>
                      void persistConfig({
                        ...config,
                        proteinSplits: config.proteinSplits.filter((x) => x.id !== s.id),
                      })
                    }
                    style={{ width: 38, height: 38, borderRadius: 9999, border: 'none', background: 'transparent', color: 'var(--md-sys-color-error)', cursor: 'pointer' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Step Splits */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span className="md-label-large">Step Splits</span>
            <TonalButton
              type="button"
              icon={<Plus size={15} />}
              style={{ minHeight: 38, padding: '0 14px' }}
              onClick={() => setSplitSheet({ open: true, kind: 'steps', editingStep: null })}
            >
              Add Split
            </TonalButton>
          </div>

          {stepOverlaps.length > 0 && (
            <div
              className="md-label-medium"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                borderRadius: 12,
                marginBottom: 8,
                backgroundColor: 'var(--semantic-amber-soft)',
                color: 'var(--semantic-amber-on)',
              }}
            >
              <AlertTriangle size={16} />
              Overlapping step splits detected — the most recently updated split takes precedence.
            </div>
          )}

          {stepSplits.length === 0 ? (
            <div className="md-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              No step splits yet (e.g., Marathon Prep 14,000 steps).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {stepSplits.map((s) => (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 14,
                    backgroundColor: 'var(--md-sys-color-surface-container-low)',
                  }}
                >
                  <div>
                    <div className="md-label-large">
                      {s.label ? `${s.label} · ` : ''}
                      {s.targetSteps.toLocaleString()} steps
                    </div>
                    <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                      {s.startDate} → {s.endDate}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete step split"
                    onClick={() =>
                      void persistConfig({
                        ...config,
                        stepSplits: stepSplits.filter((x) => x.id !== s.id),
                      })
                    }
                    style={{ width: 38, height: 38, borderRadius: 9999, border: 'none', background: 'transparent', color: 'var(--md-sys-color-error)', cursor: 'pointer' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Health Connect Sync */}
      <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Footprints size={18} style={{ color: 'var(--md-sys-color-primary)' }} />
          <h3 className="md-title-medium" style={{ margin: 0 }}>
            Health Connect
          </h3>
        </div>

        {hcAvailable ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="md-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              Pull daily step counts from Android Health Connect (Samsung Health, Google Fit, Pixel Watch, etc.). Once granted, the last 7 days also auto-sync whenever you open the app.
            </div>
            {lastStepSync && (
              <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Last synced: {new Date(lastStepSync).toLocaleString()}
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <TonalButton
                type="button"
                icon={<RefreshCw size={15} />}
                disabled={hcSyncing}
                onClick={() => void handleHealthConnectSync(7)}
              >
                {hcSyncing ? 'Syncing…' : 'Sync Last 7 Days'}
              </TonalButton>
              <TonalButton
                type="button"
                icon={<RefreshCw size={15} />}
                disabled={hcSyncing}
                onClick={() => void handleHealthConnectSync(30)}
              >
                Sync Last 30 Days
              </TonalButton>
            </div>
            {hcStatus && (
              <div className="md-label-medium" style={{ color: 'var(--md-sys-color-primary)' }}>
                {hcStatus}
              </div>
            )}
          </div>
        ) : (
          <div className="md-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
            Automatic Health Connect step sync is available in the Android APK. In a web browser, you can still tap the Steps card on the Health tab to log steps manually.
          </div>
        )}
      </Card>

      {/* Haptics & Sound Feedback */}
      <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <Vibrate size={18} style={{ color: 'var(--md-sys-color-primary)' }} />
          <h3 className="md-title-medium" style={{ margin: 0 }}>
            Haptics &amp; Sound
          </h3>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '10px 14px',
              borderRadius: 14,
              backgroundColor: 'var(--md-sys-color-surface-container-low)',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <Vibrate size={17} style={{ color: 'var(--md-sys-color-primary)', marginTop: 2, flexShrink: 0 }} />
              <div>
                <div className="md-label-large">Haptics</div>
                <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                  Subtle tactile feedback on tabs, toggles, sliders, and goal hits
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              role="switch"
              aria-label="Haptics"
              checked={feedbackPrefs.hapticsEnabled}
              onChange={(e) => updateFeedback({ hapticsEnabled: e.target.checked })}
              style={{ width: 22, height: 22, accentColor: 'var(--md-sys-color-primary)', cursor: 'pointer' }}
            />
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '10px 14px',
              borderRadius: 14,
              backgroundColor: 'var(--md-sys-color-surface-container-low)',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <Volume2 size={17} style={{ color: 'var(--md-sys-color-primary)', marginTop: 2, flexShrink: 0 }} />
              <div>
                <div className="md-label-large">Sound Effects</div>
                <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                  Soft synthesized clicks on toggles, warm pop on save, and gentle chime on goal hit
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              role="switch"
              aria-label="Sound Effects"
              checked={feedbackPrefs.soundsEnabled}
              onChange={(e) => updateFeedback({ soundsEnabled: e.target.checked })}
              style={{ width: 22, height: 22, accentColor: 'var(--md-sys-color-primary)', cursor: 'pointer' }}
            />
          </label>
        </div>
      </Card>

      <AppearanceSection prefs={themePrefs} onChange={onThemeChange} />

      <BackupSection onDataChanged={() => void loadConfig()} />

      <CalorieCalculatorSheet
        open={calcOpen}
        initialMode={config.defaultCalorieGoal.mode}
        onClose={() => setCalcOpen(false)}
        onApply={(kcal, protein, mode) => {
          void persistConfig({
            ...config,
            defaultCalorieGoal: {
              targetCalories: kcal,
              mode,
            },
            defaultProteinGoal: {
              targetProtein: protein,
            },
          });
        }}
      />

      <GoalSplitSheet
        open={splitSheet.open}
        kind={splitSheet.kind}
        editingCalorie={splitSheet.editingCal}
        editingProtein={splitSheet.editingProt}
        editingSteps={splitSheet.editingStep}
        onClose={() => setSplitSheet((s) => ({ ...s, open: false }))}
        onSaveCalorie={(split) => {
          const exists = config.calorieSplits.some((x) => x.id === split.id);
          const nextSplits = exists
            ? config.calorieSplits.map((x) => (x.id === split.id ? split : x))
            : [...config.calorieSplits, split];
          void persistConfig({ ...config, calorieSplits: nextSplits });
        }}
        onSaveProtein={(split) => {
          const exists = config.proteinSplits.some((x) => x.id === split.id);
          const nextSplits = exists
            ? config.proteinSplits.map((x) => (x.id === split.id ? split : x))
            : [...config.proteinSplits, split];
          void persistConfig({ ...config, proteinSplits: nextSplits });
        }}
        onSaveSteps={(split) => {
          const current = config.stepSplits ?? [];
          const exists = current.some((x) => x.id === split.id);
          const nextSplits = exists
            ? current.map((x) => (x.id === split.id ? split : x))
            : [...current, split];
          void persistConfig({ ...config, stepSplits: nextSplits });
        }}
      />
    </div>
  );
};
