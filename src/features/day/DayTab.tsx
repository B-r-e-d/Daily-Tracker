import React, { useEffect, useRef, useState } from 'react';
import { Check, Flame, Beef, Minus, Plus, Scale } from 'lucide-react';
import { DateSwitcher } from '../../components/DateSwitcher';
import { Card } from '../../components/m3/Card';
import { SegmentedButton } from '../../components/m3/SegmentedButton';
import { useStorage } from '../../storage/StorageContext';
import { RatingSelector } from './RatingSelector';

interface DayTabProps {
  date: string;
  onDateChange: (nextDate: string) => void;
}

type WeightUnit = 'kg' | 'lb';
const WEIGHT_UNIT_KEY = 'daily-tracker-weight-unit-v1';
const LB_PER_KG = 2.2046226218;

function loadWeightUnit(): WeightUnit {
  try {
    return localStorage.getItem(WEIGHT_UNIT_KEY) === 'lb' ? 'lb' : 'kg';
  } catch {
    return 'kg';
  }
}

function saveWeightUnit(unit: WeightUnit): void {
  try {
    localStorage.setItem(WEIGHT_UNIT_KEY, unit);
  } catch {
    // ignore storage errors
  }
}

function kgToDisplay(kg: number | undefined, unit: WeightUnit): string {
  if (typeof kg !== 'number' || !Number.isFinite(kg)) return '';
  const val = unit === 'lb' ? kg * LB_PER_KG : kg;
  return (Math.round(val * 10) / 10).toString();
}

function displayToKg(raw: string, unit: WeightUnit): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  const kg = unit === 'lb' ? num / LB_PER_KG : num;
  return Math.round(kg * 100) / 100;
}

const SCORE_LABELS: Record<number, string> = {
  1: 'Really rough',
  2: 'Tough day',
  3: 'Low energy',
  4: 'Below average',
  5: 'Okay / neutral',
  6: 'Decent day',
  7: 'Good day',
  8: 'Great day',
  9: 'Awesome day',
  10: 'Peak day',
};

export const DayTab: React.FC<DayTabProps> = ({ date, onDateChange }) => {
  const storage = useStorage();
  const [score, setScore] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [weightKg, setWeightKg] = useState<number | undefined>(undefined);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(() => loadWeightUnit());
  const [weightDraft, setWeightDraft] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [foodTotals, setFoodTotals] = useState({ calories: 0, protein: 0, count: 0 });
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedDateRef = useRef<string>('');

  useEffect(() => {
    let active = true;
    setSaveState('idle');
    Promise.all([storage.getDayRating(date), storage.getMealsByDate(date)]).then(
      ([rating, meals]) => {
        if (!active) return;
        loadedDateRef.current = date;
        setScore(typeof rating?.score === 'number' ? rating.score : null);
        setNote(rating?.note ?? '');
        setWeightKg(rating?.weightKg);
        setWeightDraft(kgToDisplay(rating?.weightKg, weightUnit));
        setFoodTotals({
          calories: meals.reduce((s, m) => s + m.calories, 0),
          protein: meals.reduce((s, m) => s + m.protein, 0),
          count: meals.length,
        });
      }
    );
    return () => {
      active = false;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [date, storage]);

  const persist = async (nextScore: number | null, nextNote: string, nextWeightKg: number | undefined) => {
    if (nextScore === null && nextWeightKg === undefined) return;
    setSaveState('saving');
    await storage.saveDayRating({
      date,
      score: nextScore ?? undefined,
      weightKg: nextWeightKg,
      note: nextNote,
      updatedAt: new Date().toISOString(),
    });
    setSaveState('saved');
  };

  const handleScoreSelect = (nextScore: number) => {
    setScore(nextScore);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    void persist(nextScore, note, weightKg);
  };

  const handleNoteChange = (nextNote: string) => {
    setNote(nextNote);
    if (score === null && weightKg === undefined) return;
    setSaveState('saving');
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (loadedDateRef.current === date) {
        void persist(score, nextNote, weightKg);
      }
    }, 300);
  };

  const handleUnitChange = (nextUnit: WeightUnit) => {
    setWeightUnit(nextUnit);
    saveWeightUnit(nextUnit);
    setWeightDraft(kgToDisplay(weightKg, nextUnit));
  };

  const handleWeightInputChange = (raw: string) => {
    setWeightDraft(raw);
    const parsedKg = displayToKg(raw, weightUnit);
    setWeightKg(parsedKg);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (parsedKg !== undefined || score !== null) {
      setSaveState('saving');
      debounceRef.current = setTimeout(() => {
        if (loadedDateRef.current === date) {
          void persist(score, note, parsedKg);
        }
      }, 250);
    }
  };

  const handleWeightStep = (delta: number) => {
    const currentDisplay = Number(weightDraft);
    const base = Number.isFinite(currentDisplay) && currentDisplay > 0 ? currentDisplay : weightUnit === 'lb' ? 160 : 70;
    const nextDisplay = Math.max(1, Math.round((base + delta) * 10) / 10);
    const nextRaw = nextDisplay.toFixed(1);
    const parsedKg = displayToKg(nextRaw, weightUnit);
    setWeightDraft(nextRaw);
    setWeightKg(parsedKg);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    void persist(score, note, parsedKg);
  };

  return (
    <div className="m3-fade-scale">
      <DateSwitcher date={date} onChange={onDateChange} />

      {/* Read-only Food Recap Chip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          padding: '10px 16px',
          marginBottom: 16,
          borderRadius: 'var(--md-sys-shape-corner-full)',
          backgroundColor: 'var(--md-sys-color-surface-container)',
          color: 'var(--md-sys-color-on-surface-variant)',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} className="md-label-large">
          <Flame size={15} style={{ color: 'var(--md-sys-color-primary)' }} />
          {foodTotals.calories.toLocaleString()} kcal
        </span>
        <span style={{ opacity: 0.4 }}>·</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} className="md-label-large">
          <Beef size={15} style={{ color: 'var(--md-sys-color-tertiary)' }} />
          {foodTotals.protein}g protein
        </span>
        <span className="md-label-medium" style={{ marginLeft: 'auto', opacity: 0.8 }}>
          {foodTotals.count} {foodTotals.count === 1 ? 'meal' : 'meals'} logged
        </span>
      </div>

      {/* 1-10 Rating Card */}
      <Card variant="filled" padding={20} style={{ marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <div>
            <h2 className="md-title-medium" style={{ margin: 0 }}>
              How was your day?
            </h2>
            <p className="md-body-medium" style={{ margin: '4px 0 0', color: 'var(--md-sys-color-on-surface-variant)' }}>
              {score ? `${score}/10 — ${SCORE_LABELS[score]}` : 'Tap a number from 1 to 10'}
            </p>
          </div>
          {saveState === 'saved' && (
            <span
              className="md-label-medium"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '4px 10px',
                borderRadius: 9999,
                backgroundColor: 'var(--semantic-green-soft)',
                color: 'var(--semantic-green-on)',
              }}
            >
              <Check size={14} /> Saved
            </span>
          )}
        </div>

        <RatingSelector value={score} onChange={handleScoreSelect} />
      </Card>

      {/* Notes Card */}
      <Card variant="filled" padding={20} style={{ marginBottom: 16 }}>
        <label htmlFor="day-notes" className="md-title-medium" style={{ display: 'block', marginBottom: 10 }}>
          Daily Notes
        </label>
        <textarea
          id="day-notes"
          rows={5}
          placeholder="How did today go? Energy, sleep, wins, anything..."
          value={note}
          onChange={(e) => handleNoteChange(e.target.value)}
          style={{
            width: '100%',
            padding: 14,
            borderRadius: 'var(--md-sys-shape-corner-medium)',
            border: '1px solid var(--md-sys-color-outline-variant)',
            backgroundColor: 'var(--md-sys-color-surface)',
            color: 'var(--md-sys-color-on-surface)',
            fontSize: '1rem',
            lineHeight: 1.5,
            resize: 'vertical',
          }}
        />
        {score === null && weightKg === undefined && note.trim().length > 0 && (
          <p className="md-label-medium" style={{ margin: '8px 0 0', color: 'var(--md-sys-color-primary)' }}>
            Pick a 1–10 score above to save your note for this day.
          </p>
        )}
      </Card>

      {/* Optional Morning Weigh-In Card */}
      <Card variant="filled" padding={18}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Scale size={18} style={{ color: 'var(--md-sys-color-primary)' }} />
            <div>
              <label htmlFor="morning-weigh-in" className="md-title-medium" style={{ display: 'block' }}>
                Morning Weigh-In
              </label>
              <div className="md-label-small" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Optional · plots on your 7-day trend
              </div>
            </div>
          </div>

          <SegmentedButton<WeightUnit>
            compact
            ariaLabel="Weight unit"
            value={weightUnit}
            onChange={handleUnitChange}
            options={[
              { value: 'kg', label: 'kg' },
              { value: 'lb', label: 'lb' },
            ]}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            aria-label="Decrease weight by 0.1"
            className="m3-state"
            onClick={() => handleWeightStep(-0.1)}
            style={{
              width: 48,
              height: 48,
              borderRadius: 'var(--md-sys-shape-corner-full)',
              border: '1px solid var(--md-sys-color-outline-variant)',
              backgroundColor: 'var(--md-sys-color-surface)',
              color: 'var(--md-sys-color-on-surface)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Minus size={18} />
          </button>

          <div style={{ flex: 1, position: 'relative' }}>
            <input
              id="morning-weigh-in"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="1"
              placeholder={weightUnit === 'lb' ? 'e.g. 164.2' : 'e.g. 74.5'}
              value={weightDraft}
              onChange={(e) => handleWeightInputChange(e.target.value)}
              style={{
                width: '100%',
                minHeight: 48,
                padding: '0 44px 0 14px',
                borderRadius: 12,
                border: '1px solid var(--md-sys-color-outline)',
                backgroundColor: 'var(--md-sys-color-surface)',
                color: 'var(--md-sys-color-on-surface)',
                fontSize: '1.05rem',
                fontWeight: 600,
                textAlign: 'center',
                boxSizing: 'border-box',
              }}
            />
            <span
              className="md-label-large"
              style={{
                position: 'absolute',
                right: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--md-sys-color-on-surface-variant)',
                pointerEvents: 'none',
              }}
            >
              {weightUnit}
            </span>
          </div>

          <button
            type="button"
            aria-label="Increase weight by 0.1"
            className="m3-state"
            onClick={() => handleWeightStep(0.1)}
            style={{
              width: 48,
              height: 48,
              borderRadius: 'var(--md-sys-shape-corner-full)',
              border: '1px solid var(--md-sys-color-outline-variant)',
              backgroundColor: 'var(--md-sys-color-surface)',
              color: 'var(--md-sys-color-on-surface)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Plus size={18} />
          </button>
        </div>
      </Card>
    </div>
  );
};
