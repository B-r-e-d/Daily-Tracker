import React from 'react';
import { getMoodColor } from '../../domain/goals';
import { triggerTap } from '../../native/feedback';

interface RatingSelectorProps {
  value: number | null;
  onChange: (score: number) => void;
}

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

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
        const mood = getMoodColor(score);
        return (
          <button
            key={score}
            type="button"
            aria-label={`Rate day ${score}`}
            aria-pressed={selected}
            data-mood-color={mood.bg}
            className="m3-state"
            onPointerDown={() => triggerTap()}
            onClick={() => onChange(score)}
            style={{
              minHeight: 54,
              borderRadius: 'var(--md-sys-shape-corner-full)',
              border: selected
                ? `2px solid ${mood.border}`
                : `1.5px solid color-mix(in srgb, ${mood.bg} 45%, var(--md-sys-color-outline-variant))`,
              backgroundColor: selected
                ? mood.bg
                : 'var(--md-sys-color-surface-container-low)',
              color: selected ? mood.fg : 'var(--md-sys-color-on-surface)',
              boxShadow: selected ? `0 3px 10px ${mood.bg}55` : 'none',
              fontWeight: selected ? 700 : 600,
              fontSize: '1.08rem',
              cursor: 'pointer',
              transform: selected ? 'scale(1.05)' : 'scale(1)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              padding: '4px 0',
            }}
          >
            <span style={{ lineHeight: 1 }}>{score}</span>
            {!selected && (
              <span
                aria-hidden="true"
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 9999,
                  backgroundColor: mood.bg,
                  opacity: 0.85,
                }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
};
