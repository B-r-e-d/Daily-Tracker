import React, { useEffect, useRef, useState } from 'react';
import {
  triggerSliderEnd,
  triggerSliderStart,
  triggerSliderTick,
  triggerTap,
} from '../../native/feedback';

interface SliderProps {
  label: string;
  value: number;
  min?: number;
  max: number;
  step?: number;
  unit: string;
  requiredBadge?: string;
  onChange: (value: number) => void;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  value,
  min = 0,
  max: initialMax,
  step = 1,
  unit,
  requiredBadge,
  onChange,
}) => {
  const [effectiveMax, setEffectiveMax] = useState(Math.max(initialMax, value));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const lastValRef = useRef<number>(value);

  useEffect(() => {
    lastValRef.current = value;
  }, [value]);

  useEffect(() => {
    if (value > effectiveMax) {
      setEffectiveMax(value);
    }
  }, [value, effectiveMax]);

  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);

  const commitDraft = () => {
    const parsed = Number(draft);
    if (!Number.isNaN(parsed) && parsed >= min) {
      const rounded = Math.round(parsed);
      if (rounded > effectiveMax) {
        setEffectiveMax(rounded);
      }
      onChange(rounded);
    }
    setEditing(false);
  };

  const pct = effectiveMax > min ? Math.min(100, Math.max(0, ((value - min) / (effectiveMax - min)) * 100)) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="md-title-medium">{label}</span>
          {requiredBadge && (
            <span
              className="md-label-medium"
              style={{
                padding: '2px 8px',
                borderRadius: 'var(--md-sys-shape-corner-full)',
                backgroundColor: 'var(--md-sys-color-primary-container)',
                color: 'var(--md-sys-color-on-primary-container)',
              }}
            >
              {requiredBadge}
            </span>
          )}
        </div>

        {editing ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              type="number"
              aria-label={`${label} value`}
              autoFocus
              min={min}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitDraft();
                if (e.key === 'Escape') setEditing(false);
              }}
              style={{
                width: 84,
                height: 36,
                padding: '0 10px',
                borderRadius: 10,
                border: '2px solid var(--md-sys-color-primary)',
                backgroundColor: 'var(--md-sys-color-surface-container-highest)',
                color: 'var(--md-sys-color-on-surface)',
                fontWeight: 600,
                fontSize: '0.95rem',
                textAlign: 'right',
              }}
            />
            <span className="md-label-large" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              {unit}
            </span>
          </div>
        ) : (
          <button
            type="button"
            aria-label={`Edit ${label}`}
            className="m3-state"
            onPointerDown={() => triggerTap()}
            onClick={() => {
              setDraft(String(value));
              setEditing(true);
            }}
            style={{
              minHeight: 36,
              padding: '4px 12px',
              borderRadius: 'var(--md-sys-shape-corner-full)',
              border: '1px solid var(--md-sys-color-outline-variant)',
              backgroundColor: 'var(--md-sys-color-surface-container-highest)',
              color: 'var(--md-sys-color-primary)',
              fontWeight: 600,
              fontSize: '0.95rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {value.toLocaleString()} {unit}
          </button>
        )}
      </div>

      <input
        type="range"
        aria-label={label}
        className="m3-slider-input"
        min={min}
        max={effectiveMax}
        step={step}
        value={value}
        style={{ '--slider-pct': `${pct}%` } as React.CSSProperties}
        onPointerDown={() => triggerSliderStart()}
        onPointerUp={() => triggerSliderEnd()}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (next !== lastValRef.current) {
            lastValRef.current = next;
            triggerSliderTick();
          }
          onChange(next);
        }}
      />
    </div>
  );
};
