import React from 'react';
import { triggerToggle } from '../../native/feedback';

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
        alignItems: 'stretch',
        borderRadius: '9999px',
        border: '1px solid var(--md-sys-color-outline)',
        overflow: 'hidden',
        isolation: 'isolate',
        backgroundColor: 'var(--md-sys-color-surface)',
        maxWidth: '100%',
      }}
    >
      {options.map((opt, idx) => {
        const selected = opt.value === value;
        const isLast = idx === options.length - 1;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            className="m3-state m3-segmented-btn"
            onPointerDown={() => {
              if (!selected) triggerToggle();
            }}
            onClick={() => onChange(opt.value)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: '1 1 auto',
              minHeight: compact ? 36 : 42,
              minWidth: compact ? 44 : 56,
              padding: compact ? '0 12px' : '0 16px',
              margin: 0,
              borderTop: 'none',
              borderBottom: 'none',
              borderLeft: 'none',
              borderRight: isLast ? 'none' : '1px solid var(--md-sys-color-outline)',
              borderRadius: 0,
              outline: 'none',
              boxShadow: 'none',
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
