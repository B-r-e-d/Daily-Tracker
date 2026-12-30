import React, { useState } from 'react';
import { Check, Footprints, Pencil, RefreshCw } from 'lucide-react';
import { BottomSheet } from '../../components/m3/BottomSheet';
import { FilledButton, TextButton, TonalButton } from '../../components/m3/Button';
import { Card } from '../../components/m3/Card';
import { gradeSteps } from '../../domain/goals';

interface StepsCardProps {
  steps: number | null;
  targetSteps: number;
  tolerancePct: number;
  canSync: boolean;
  syncing: boolean;
  onSaveSteps: (nextSteps: number | undefined) => Promise<void>;
  onSync: () => Promise<void>;
}

const STATUS_COLORS = {
  green: 'var(--grade-green-bg)',
  amber: 'var(--grade-amber-bg)',
  red: 'var(--grade-red-bg)',
} as const;

export const StepsCard: React.FC<StepsCardProps> = ({
  steps,
  targetSteps,
  tolerancePct,
  canSync,
  syncing,
  onSaveSteps,
  onSync,
}) => {
  const [editOpen, setEditOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const safeTarget = Math.max(1, targetSteps);
  const hasSteps = steps !== null;
  const grade = hasSteps ? gradeSteps(steps, safeTarget, tolerancePct) : null;
  const pct = hasSteps ? Math.min(100, Math.round((steps / safeTarget) * 100)) : 0;
  const barColor = grade ? STATUS_COLORS[grade.status] : 'var(--md-sys-color-primary)';

  const openEditor = () => {
    setDraft(hasSteps ? String(steps) : '');
    setEditOpen(true);
  };

  const handleSave = async () => {
    const trimmed = draft.trim();
    setSaving(true);
    try {
      if (trimmed === '') {
        await onSaveSteps(undefined);
      } else {
        const parsed = Math.max(0, Math.round(Number(trimmed)));
        if (!Number.isNaN(parsed)) {
          await onSaveSteps(parsed);
        }
      }
      setEditOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Card variant="filled" style={{ marginBottom: 14, padding: '14px 16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 8,
          }}
        >
          <button
            type="button"
            aria-label="Edit steps"
            onClick={openEditor}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              background: 'transparent',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              color: 'inherit',
              textAlign: 'left',
              flex: 1,
              minWidth: 0,
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 'var(--md-sys-shape-corner-full)',
                background:
                  grade?.status === 'green'
                    ? 'var(--grade-green-bg)'
                    : 'var(--md-sys-color-secondary-container)',
                color:
                  grade?.status === 'green'
                    ? 'var(--grade-green-fg)'
                    : 'var(--md-sys-color-on-secondary-container)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {grade?.status === 'green' ? <Check size={17} /> : <Footprints size={17} />}
            </div>

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 6,
                  flexWrap: 'wrap',
                }}
              >
                <span className="m3-title-medium" style={{ fontWeight: 700 }}>
                  {hasSteps ? steps.toLocaleString() : '—'}
                </span>
                <span
                  className="m3-body-medium"
                  style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                >
                  / {safeTarget.toLocaleString()} steps
                </span>
                <Pencil
                  size={13}
                  style={{ color: 'var(--md-sys-color-on-surface-variant)', opacity: 0.7 }}
                />
              </div>
            </div>
          </button>

          {canSync && (
            <TonalButton
              disabled={syncing}
              onClick={() => void onSync()}
              style={{ minHeight: 36, padding: '0 14px', fontSize: '0.82rem' }}
              icon={
                <RefreshCw
                  size={14}
                  style={syncing ? { animation: 'spin 1s linear infinite' } : undefined}
                />
              }
            >
              {syncing ? 'Syncing' : 'Sync'}
            </TonalButton>
          )}
        </div>

        <div
          style={{
            height: 6,
            borderRadius: 'var(--md-sys-shape-corner-full)',
            background: 'var(--md-sys-color-surface-container-highest)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${pct}%`,
              background: barColor,
              borderRadius: 'var(--md-sys-shape-corner-full)',
              transition: 'width 240ms cubic-bezier(0.2, 0, 0, 1)',
            }}
          />
        </div>
      </Card>

      <BottomSheet open={editOpen} onClose={() => setEditOpen(false)} title="Daily Steps">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label
              htmlFor="daily-steps-input"
              className="m3-label-medium"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Step count
            </label>
            <input
              id="daily-steps-input"
              className="m3-input"
              type="number"
              inputMode="numeric"
              min={0}
              step={100}
              placeholder="e.g. 8500"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <div
              className="m3-body-small"
              style={{ color: 'var(--md-sys-color-on-surface-variant)', marginTop: 6 }}
            >
              Goal: {safeTarget.toLocaleString()} steps · Leave blank to clear
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <TextButton onClick={() => setEditOpen(false)}>Cancel</TextButton>
            <FilledButton disabled={saving} onClick={() => void handleSave()}>
              Save
            </FilledButton>
          </div>
        </div>
      </BottomSheet>
    </>
  );
};
