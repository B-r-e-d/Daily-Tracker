import React from 'react';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedButtonProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  compact?: boolean;
  ariaLabel?: string;
}

export function SegmentedButton<T extends string>({
  options,
  value,
  onChange,
  compact = false,
  ariaLabel,
}: SegmentedButtonProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      style={{
        display: 'inline-flex',
        borderRadius: 'var(--md-sys-shape-corner-full)',
        border: '1px solid var(--md-sys-color-outline)',
        overflow: 'hidden',
        backgroundColor: 'var(--md-sys-color-surface)',
      }}
    >
      {options.map((opt, idx) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            className="m3-state"
            onClick={() => onChange(opt.value)}
            style={{
              minHeight: compact ? 36 : 42,
              padding: compact ? '0 12px' : '0 16px',
              border: 'none',
              borderLeft: idx > 0 ? '1px solid var(--md-sys-color-outline)' : undefined,
              backgroundColor: selected
                ? 'var(--md-sys-color-secondary-container)'
                : 'transparent',
              color: selected
                ? 'var(--md-sys-color-on-secondary-container)'
                : 'var(--md-sys-color-on-surface)',
              fontWeight: selected ? 600 : 500,
              fontSize: compact ? '0.8rem' : '0.875rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
