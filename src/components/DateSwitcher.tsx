import React, { useRef } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatReadableDate, shiftDateKey } from '../domain/dateUtils';
import { triggerTap } from '../native/feedback';

interface DateSwitcherProps {
  date: string;
  onChange: (nextDate: string) => void;
}

export const DateSwitcher: React.FC<DateSwitcherProps> = ({ date, onChange }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      style={{
        position: 'sticky',
        top: 'var(--safe-top)',
        zIndex: 20,
        padding: '8px 0 12px',
        backgroundColor: 'var(--md-sys-color-surface)',
      }}
    >
      <div
        className="m3-amoled-border"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: 'var(--md-sys-color-surface-container)',
          borderRadius: 'var(--md-sys-shape-corner-full)',
          padding: '4px 6px',
        }}
      >
        <button
          type="button"
          aria-label="Previous day"
          className="m3-state"
          onPointerDown={() => triggerTap()}
          onClick={() => onChange(shiftDateKey(date, -1))}
          style={{
            width: 44,
            height: 44,
            borderRadius: 9999,
            border: 'none',
            backgroundColor: 'transparent',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <ChevronLeft size={22} />
        </button>

        <button
          type="button"
          aria-label="Pick date"
          className="m3-state"
          onPointerDown={() => triggerTap()}
          onClick={() => {
            const el = inputRef.current;
            if (!el) return;
            if (typeof el.showPicker === 'function') {
              el.showPicker();
            } else {
              el.click();
            }
          }}
          style={{
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            minHeight: 44,
            padding: '0 16px',
            borderRadius: 9999,
            border: 'none',
            backgroundColor: 'transparent',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '0.98rem',
          }}
        >
          <Calendar size={17} style={{ color: 'var(--md-sys-color-primary)' }} />
          <span>{formatReadableDate(date)}</span>
          <input
            ref={inputRef}
            type="date"
            aria-label="Jump to date"
            value={date}
            onChange={(e) => {
              if (e.target.value) onChange(e.target.value);
            }}
            style={{
              position: 'absolute',
              opacity: 0,
              pointerEvents: 'none',
              width: 1,
              height: 1,
            }}
          />
        </button>

        <button
          type="button"
          aria-label="Next day"
          className="m3-state"
          onPointerDown={() => triggerTap()}
          onClick={() => onChange(shiftDateKey(date, 1))}
          style={{
            width: 44,
            height: 44,
            borderRadius: 9999,
            border: 'none',
            backgroundColor: 'transparent',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <ChevronRight size={22} />
        </button>
      </div>
    </div>
  );
};
