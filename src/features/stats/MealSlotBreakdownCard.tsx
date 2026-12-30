import React, { useMemo, useState } from 'react';
import { Card } from '../../components/m3/Card';
import { SegmentedButton } from '../../components/m3/SegmentedButton';
import { shiftDateKey, todayKey } from '../../domain/dateUtils';
import { computeMealSlotBreakdown } from '../../domain/stats';
import type { MealEntry, MealSlot } from '../../domain/types';

type Period = '7d' | '30d' | 'year';

interface MealSlotBreakdownCardProps {
  meals: MealEntry[];
}

const SLOT_STYLE: Record<MealSlot, { label: string; color: string }> = {
  breakfast: { label: 'Breakfast', color: 'var(--md-sys-color-primary)' },
  lunch: { label: 'Lunch', color: 'var(--md-sys-color-tertiary)' },
  dinner: { label: 'Dinner', color: 'var(--md-sys-color-secondary)' },
  extra: { label: 'Extra / Snacks', color: 'var(--semantic-amber-mid)' },
};

export const MealSlotBreakdownCard: React.FC<MealSlotBreakdownCardProps> = ({ meals }) => {
  const [period, setPeriod] = useState<Period>('30d');

  const filteredMeals = useMemo(() => {
    if (period === 'year') return meals;
    const today = todayKey();
    const cutoff = shiftDateKey(today, period === '7d' ? -6 : -29);
    return meals.filter((m) => m.date >= cutoff);
  }, [meals, period]);

  const breakdown = useMemo(() => computeMealSlotBreakdown(filteredMeals), [filteredMeals]);
  const hasData = breakdown.some((b) => b.pct > 0);

  return (
    <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 14,
          flexWrap: 'nowrap',
        }}
      >
        <h3
          className="md-title-medium"
          style={{
            margin: 0,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            minWidth: 0,
          }}
        >
          Meal-Slot Split
        </h3>
        <div style={{ flexShrink: 0 }}>
          <SegmentedButton<Period>
            compact
            ariaLabel="Breakdown period"
            value={period}
            onChange={setPeriod}
            options={[
              { value: '7d', label: '7d' },
              { value: '30d', label: '30d' },
              { value: 'year', label: 'Year' },
            ]}
          />
        </div>
      </div>

      {!hasData ? (
        <div
          className="md-body-medium"
          style={{
            padding: '20px 14px',
            textAlign: 'center',
            borderRadius: 16,
            backgroundColor: 'var(--md-sys-color-surface-container-low)',
            color: 'var(--md-sys-color-on-surface-variant)',
          }}
        >
          No meals logged in this period yet.
        </div>
      ) : (
        <>
          <div
            style={{
              display: 'flex',
              height: 16,
              borderRadius: 9999,
              overflow: 'hidden',
              backgroundColor: 'var(--md-sys-color-surface-container-highest)',
              marginBottom: 14,
            }}
          >
            {breakdown.map((b) =>
              b.pct > 0 ? (
                <div
                  key={b.slot}
                  title={`${SLOT_STYLE[b.slot].label}: ${b.pct}%`}
                  style={{
                    width: `${b.pct}%`,
                    backgroundColor: SLOT_STYLE[b.slot].color,
                    transition: 'width 300ms var(--md-sys-motion-easing-emphasized)',
                  }}
                />
              ) : null
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {breakdown.map((b) => (
              <div
                key={b.slot}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 14px',
                  borderRadius: 12,
                  backgroundColor: 'var(--md-sys-color-surface-container-low)',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                    minWidth: 0,
                    whiteSpace: 'nowrap',
                  }}
                  className="md-label-large"
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 9999,
                      backgroundColor: SLOT_STYLE[b.slot].color,
                      flexShrink: 0,
                    }}
                  />
                  {SLOT_STYLE[b.slot].label}
                </span>
                <span
                  className="md-label-large"
                  style={{
                    color: 'var(--md-sys-color-on-surface-variant)',
                    whiteSpace: 'nowrap',
                    fontVariantNumeric: 'tabular-nums',
                    flexShrink: 0,
                  }}
                >
                  <strong style={{ color: 'var(--md-sys-color-on-surface)' }}>{b.pct}%</strong> · {b.avgKcal.toLocaleString()} kcal/d
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
};
