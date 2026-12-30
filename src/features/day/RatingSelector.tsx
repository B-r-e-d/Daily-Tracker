import React from 'react';
import { gradeMood } from '../../domain/goals';
import { triggerTap } from '../../native/feedback';

interface RatingSelectorProps {
  value: number | null;
  onChange: (score: number) => void;
}

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function pillColors(score: number, selected: boolean) {
  const status = gradeMood(score);
  if (!selected) {
    return {
      bg: 'var(--md-sys-color-surface-container-low)',
      fg: 'var(--md-sys-color-on-surface)',
      border: '1px solid var(--md-sys-color-outline-variant)',
    };
  }
  if (status === 'green') {
    return {
      bg: 'var(--semantic-green-mid)',
      fg: '#ffffff',
      border: '2px solid var(--semantic-green-strong)',
    };
  }
  if (status === 'amber') {
    return {
      bg: 'var(--semantic-amber-mid)',
      fg: '#1D1B20',
      border: '2px solid var(--semantic-amber-strong)',
    };
  }
  return {
    bg: 'var(--semantic-red-mid)',
    fg: '#ffffff',
    border: '2px solid var(--semantic-red-strong)',
  };
}

export const RatingSelector: React.FC<RatingSelectorProps> = ({ value, onChange }) => {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        gap: 10,
      }}
    >
      {SCORES.map((score) => {
        const selected = value === score;
        const colors = pillColors(score, selected);
        return (
          <button
            key={score}
            type="button"
            aria-label={`Rate day ${score}`}
            aria-pressed={selected}
            className="m3-state"
            onClick={() => {
              triggerTap();
              onChange(score);
            }}
            style={{
              minHeight: 54,
              borderRadius: 'var(--md-sys-shape-corner-full)',
              border: colors.border,
              backgroundColor: colors.bg,
              color: colors.fg,
              fontWeight: selected ? 700 : 600,
              fontSize: '1.1rem',
              cursor: 'pointer',
              transform: selected ? 'scale(1.04)' : 'scale(1)',
            }}
          >
            {score}
          </button>
        );
      })}
    </div>
  );
};
