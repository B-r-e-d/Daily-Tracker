import React, { useEffect, useState } from 'react';
import { BottomSheet } from '../../components/m3/BottomSheet';
import { FilledButton } from '../../components/m3/Button';
import { SegmentedButton } from '../../components/m3/SegmentedButton';
import { todayKey, shiftDateKey } from '../../domain/dateUtils';
import type { CalorieSplit, GoalMode, ProteinSplit, StepSplit } from '../../domain/types';

interface GoalSplitSheetProps {
  open: boolean;
  kind: 'calorie' | 'protein' | 'steps';
  editingCalorie?: CalorieSplit | null;
  editingProtein?: ProteinSplit | null;
  editingSteps?: StepSplit | null;
  onClose: () => void;
  onSaveCalorie: (split: CalorieSplit) => void;
  onSaveProtein: (split: ProteinSplit) => void;
  onSaveSteps: (split: StepSplit) => void;
}

export const GoalSplitSheet: React.FC<GoalSplitSheetProps> = ({
  open,
  kind,
  editingCalorie,
  editingProtein,
  editingSteps,
  onClose,
  onSaveCalorie,
  onSaveProtein,
  onSaveSteps,
}) => {
  const [startDate, setStartDate] = useState(todayKey());
  const [endDate, setEndDate] = useState(shiftDateKey(todayKey(), 60));
  const [label, setLabel] = useState('');
  const [target, setTarget] = useState(kind === 'calorie' ? 2000 : kind === 'protein' ? 160 : 10000);
  const [mode, setMode] = useState<GoalMode>('cut');

  useEffect(() => {
    if (!open) return;
    if (kind === 'calorie' && editingCalorie) {
      setStartDate(editingCalorie.startDate);
      setEndDate(editingCalorie.endDate);
      setLabel(editingCalorie.label ?? '');
      setTarget(editingCalorie.targetCalories);
      setMode(editingCalorie.mode);
    } else if (kind === 'protein' && editingProtein) {
      setStartDate(editingProtein.startDate);
      setEndDate(editingProtein.endDate);
      setLabel(editingProtein.label ?? '');
      setTarget(editingProtein.targetProtein);
    } else if (kind === 'steps' && editingSteps) {
      setStartDate(editingSteps.startDate);
      setEndDate(editingSteps.endDate);
      setLabel(editingSteps.label ?? '');
      setTarget(editingSteps.targetSteps);
    } else {
      const today = todayKey();
      setStartDate(today);
      setEndDate(shiftDateKey(today, 60));
      setLabel('');
      setTarget(kind === 'calorie' ? 2000 : kind === 'protein' ? 160 : 10000);
      setMode('cut');
    }
  }, [open, kind, editingCalorie, editingProtein, editingSteps]);

  const valid = startDate && endDate && startDate <= endDate && target > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const now = new Date().toISOString();
    if (kind === 'calorie') {
      onSaveCalorie({
        id: editingCalorie?.id ?? `cs_${Date.now()}`,
        startDate,
        endDate,
        targetCalories: Math.round(target),
        mode,
        label: label.trim() || undefined,
        updatedAt: now,
      });
    } else if (kind === 'protein') {
      onSaveProtein({
        id: editingProtein?.id ?? `ps_${Date.now()}`,
        startDate,
        endDate,
        targetProtein: Math.round(target),
        label: label.trim() || undefined,
        updatedAt: now,
      });
    } else {
      onSaveSteps({
        id: editingSteps?.id ?? `ss_${Date.now()}`,
        startDate,
        endDate,
        targetSteps: Math.round(target),
        label: label.trim() || undefined,
        updatedAt: now,
      });
    }
    onClose();
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    minHeight: 48,
    padding: '0 14px',
    borderRadius: 14,
    border: '1px solid var(--md-sys-color-outline)',
    backgroundColor: 'var(--md-sys-color-surface)',
    color: 'var(--md-sys-color-on-surface)',
    fontSize: '0.95rem',
  };

  const title =
    kind === 'calorie'
      ? 'Calorie Goal Split'
      : kind === 'protein'
        ? 'Protein Goal Split'
        : 'Step Goal Split';

  return (
    <BottomSheet open={open} onClose={onClose} title={title}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="md-label-large">Start Date</span>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={inputStyle} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="md-label-large">End Date</span>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={inputStyle} />
          </label>
        </div>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="md-label-large">Label (optional)</span>
          <input
            type="text"
            placeholder={
              kind === 'calorie'
                ? 'e.g., Spring Cut'
                : kind === 'protein'
                  ? 'e.g., High Protein Block'
                  : 'e.g., Marathon Prep'
            }
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            style={inputStyle}
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="md-label-large">
            {kind === 'calorie'
              ? 'Daily Calories (kcal)'
              : kind === 'protein'
                ? 'Daily Protein (g)'
                : 'Daily Steps'}
          </span>
          <input
            type="number"
            min={1}
            step={kind === 'steps' ? 500 : 1}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            style={inputStyle}
          />
        </label>

        {kind === 'calorie' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="md-label-large">Mode</span>
            <SegmentedButton<GoalMode>
              ariaLabel="Split calorie mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'cut', label: 'Cut' },
                { value: 'bulk', label: 'Bulk' },
              ]}
            />
          </div>
        )}

        {startDate > endDate && (
          <div className="md-label-medium" style={{ color: 'var(--md-sys-color-error)' }}>
            End date must be on or after start date.
          </div>
        )}

        <FilledButton type="submit" fullWidth disabled={!valid}>
          Save Split
        </FilledButton>
      </form>
    </BottomSheet>
  );
};
