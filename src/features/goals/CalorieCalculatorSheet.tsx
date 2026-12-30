import React, { useEffect, useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { BottomSheet } from '../../components/m3/BottomSheet';
import { FilledButton } from '../../components/m3/Button';
import { Card } from '../../components/m3/Card';
import { SegmentedButton } from '../../components/m3/SegmentedButton';
import {
  BULK_OFFSETS,
  CUT_OFFSETS,
  calculateTargets,
  ftInToCm,
  lbToKg,
  type ActivityLevel,
  type PaceLevel,
  type Sex,
} from '../../domain/calculator';
import type { GoalMode } from '../../domain/types';

export interface CalorieCalculatorSheetProps {
  open: boolean;
  initialMode: GoalMode;
  onClose: () => void;
  onApply: (kcal: number, protein: number, mode: GoalMode) => void;
}

type UnitSystem = 'metric' | 'imperial';

const ACTIVITY_OPTIONS: Array<{ value: ActivityLevel; label: string }> = [
  { value: 'sedentary', label: 'Sedentary — little or no exercise' },
  { value: 'light', label: 'Light — 1–3 days/week' },
  { value: 'moderate', label: 'Moderate — 3–5 days/week' },
  { value: 'active', label: 'Active — 6–7 days/week' },
  { value: 'very_active', label: 'Very active — physical job or 2×/day' },
];

export const CalorieCalculatorSheet: React.FC<CalorieCalculatorSheetProps> = ({
  open,
  initialMode,
  onClose,
  onApply,
}) => {
  const [units, setUnits] = useState<UnitSystem>('metric');
  const [mode, setMode] = useState<GoalMode>(initialMode);
  const [sex, setSex] = useState<Sex>('male');
  const [age, setAge] = useState<number>(28);
  const [heightCm, setHeightCm] = useState<number>(175);
  const [weightKg, setWeightKg] = useState<number>(75);
  const [feet, setFeet] = useState<number>(5);
  const [inches, setInches] = useState<number>(9);
  const [weightLb, setWeightLb] = useState<number>(165);
  const [activity, setActivity] = useState<ActivityLevel>('moderate');
  const [pace, setPace] = useState<PaceLevel>('standard');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  const handleUnitChange = (next: UnitSystem) => {
    if (next === units) return;
    if (next === 'imperial') {
      const totalInches = heightCm / 2.54;
      const ft = Math.floor(totalInches / 12);
      const inch = Math.round(totalInches - ft * 12);
      setFeet(ft);
      setInches(inch === 12 ? 0 : inch);
      if (inch === 12) setFeet(ft + 1);
      setWeightLb(Math.round(weightKg / 0.45359237));
    } else {
      setHeightCm(Math.round(ftInToCm(feet, inches)));
      setWeightKg(Math.round(lbToKg(weightLb)));
    }
    setUnits(next);
  };

  const result = useMemo(() => {
    const effectiveHeightCm =
      units === 'metric' ? Math.max(100, heightCm || 100) : Math.max(100, ftInToCm(feet || 0, inches || 0));
    const effectiveWeightKg =
      units === 'metric' ? Math.max(30, weightKg || 30) : Math.max(30, lbToKg(weightLb || 66));
    const effectiveAge = Math.min(100, Math.max(14, age || 18));

    return calculateTargets({
      weightKg: effectiveWeightKg,
      heightCm: effectiveHeightCm,
      age: effectiveAge,
      sex,
      activity,
      mode,
      pace,
    });
  }, [units, heightCm, weightKg, feet, inches, weightLb, age, sex, activity, mode, pace]);

  const offsets = mode === 'cut' ? CUT_OFFSETS : BULK_OFFSETS;
  const sign = mode === 'cut' ? '−' : '+';

  const fieldStyle: React.CSSProperties = {
    width: '100%',
    minHeight: 48,
    padding: '0 14px',
    borderRadius: 12,
    border: '1px solid var(--md-sys-color-outline)',
    backgroundColor: 'var(--md-sys-color-surface)',
    color: 'var(--md-sys-color-on-surface)',
    fontSize: '0.95rem',
    fontWeight: 600,
    boxSizing: 'border-box',
  };

  const handleApply = () => {
    onApply(result.targetCalories, result.suggestedProtein, mode);
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Calorie & Protein Calculator">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Units & Goal Mode */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center' }}>
          <SegmentedButton<UnitSystem>
            ariaLabel="Units"
            compact
            value={units}
            onChange={handleUnitChange}
            options={[
              { value: 'metric', label: 'Metric (cm / kg)' },
              { value: 'imperial', label: 'Imperial (ft / lb)' },
            ]}
          />
          <SegmentedButton<GoalMode>
            ariaLabel="Goal mode"
            compact
            value={mode}
            onChange={setMode}
            options={[
              { value: 'cut', label: 'Cut' },
              { value: 'bulk', label: 'Bulk' },
            ]}
          />
        </div>

        {/* Sex & Age */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 12, alignItems: 'end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              Sex
            </span>
            <SegmentedButton<Sex>
              ariaLabel="Sex"
              value={sex}
              onChange={setSex}
              options={[
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
              ]}
            />
          </div>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              Age
            </span>
            <input
              type="number"
              aria-label="Age"
              min={14}
              max={100}
              value={age}
              onChange={(e) => setAge(Number(e.target.value))}
              style={fieldStyle}
            />
          </label>
        </div>

        {/* Height & Weight */}
        {units === 'metric' ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Height (cm)
              </span>
              <input
                type="number"
                aria-label="Height (cm)"
                min={100}
                max={250}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                style={fieldStyle}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Weight (kg)
              </span>
              <input
                type="number"
                aria-label="Weight (kg)"
                min={30}
                max={300}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                style={fieldStyle}
              />
            </label>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Feet
              </span>
              <input
                type="number"
                aria-label="Feet"
                min={3}
                max={8}
                value={feet}
                onChange={(e) => setFeet(Number(e.target.value))}
                style={fieldStyle}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Inches
              </span>
              <input
                type="number"
                aria-label="Inches"
                min={0}
                max={11}
                value={inches}
                onChange={(e) => setInches(Number(e.target.value))}
                style={fieldStyle}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Weight (lb)
              </span>
              <input
                type="number"
                aria-label="Weight (lb)"
                min={66}
                max={660}
                value={weightLb}
                onChange={(e) => setWeightLb(Number(e.target.value))}
                style={fieldStyle}
              />
            </label>
          </div>
        )}

        {/* Activity Level */}
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
            Activity level
          </span>
          <select
            aria-label="Activity level"
            value={activity}
            onChange={(e) => setActivity(e.target.value as ActivityLevel)}
            style={fieldStyle}
          >
            {ACTIVITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {/* Pace */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
            Goal pace ({mode === 'cut' ? 'daily deficit' : 'daily surplus'})
          </span>
          <SegmentedButton<PaceLevel>
            ariaLabel="Goal pace"
            compact
            value={pace}
            onChange={setPace}
            options={[
              { value: 'gentle', label: `Gentle (${sign}${offsets.gentle})` },
              { value: 'standard', label: `Standard (${sign}${offsets.standard})` },
              { value: 'aggressive', label: `Aggressive (${sign}${offsets.aggressive})` },
            ]}
          />
        </div>

        {/* Live Output Preview Card */}
        <Card
          variant="filled"
          padding={16}
          style={{
            backgroundColor: 'var(--md-sys-color-primary-container)',
            color: 'var(--md-sys-color-on-primary-container)',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, textAlign: 'center' }}>
            <div>
              <div className="md-label-medium" style={{ opacity: 0.85 }}>
                Maintenance
              </div>
              <div className="md-title-large" style={{ fontWeight: 700, marginTop: 2 }}>
                {result.maintenanceCalories.toLocaleString()}
              </div>
              <div className="md-label-small" style={{ opacity: 0.8 }}>
                kcal/day
              </div>
            </div>
            <div>
              <div className="md-label-medium" style={{ opacity: 0.85 }}>
                Suggested Target
              </div>
              <div className="md-title-large" style={{ fontWeight: 700, marginTop: 2 }}>
                {result.targetCalories.toLocaleString()}
              </div>
              <div className="md-label-small" style={{ opacity: 0.8 }}>
                kcal ({mode})
              </div>
            </div>
            <div>
              <div className="md-label-medium" style={{ opacity: 0.85 }}>
                Protein
              </div>
              <div className="md-title-large" style={{ fontWeight: 700, marginTop: 2 }}>
                {result.suggestedProtein}g
              </div>
              <div className="md-label-small" style={{ opacity: 0.8 }}>
                ~1.8 g/kg
              </div>
            </div>
          </div>
        </Card>

        <p
          className="md-label-medium"
          style={{
            margin: 0,
            textAlign: 'center',
            color: 'var(--md-sys-color-on-surface-variant)',
          }}
        >
          Estimated starting point — adjust over time based on progress.
        </p>

        <FilledButton
          type="button"
          fullWidth
          icon={<Calculator size={18} />}
          onClick={handleApply}
        >
          Use these numbers
        </FilledButton>
      </div>
    </BottomSheet>
  );
};
