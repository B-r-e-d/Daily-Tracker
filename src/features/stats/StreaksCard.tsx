import React from 'react';
import { Flame, Trophy } from 'lucide-react';
import { Card } from '../../components/m3/Card';
import type { StreakSummary } from '../../domain/stats';
import type { StatsMetric } from './StatsTab';

interface StreaksCardProps {
  metric: StatsMetric;
  all: StreakSummary;
  calories: StreakSummary;
  protein: StreakSummary;
  steps: StreakSummary;
}

export const StreaksCard: React.FC<StreaksCardProps> = ({
  metric,
  all,
  calories,
  protein,
  steps,
}) => {
  const items =
    metric === 'all'
      ? [
          { title: 'Overall', data: all },
          { title: 'Calories', data: calories },
          { title: 'Protein', data: protein },
          { title: 'Steps', data: steps },
        ]
      : metric === 'calories'
        ? [{ title: 'Calories', data: calories }]
        : metric === 'protein'
          ? [{ title: 'Protein', data: protein }]
          : [{ title: 'Steps', data: steps }];

  return (
    <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <Trophy size={18} style={{ color: 'var(--md-sys-color-primary)' }} />
        <h3 className="md-title-medium" style={{ margin: 0 }}>
          Streaks & Hit Rate
        </h3>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: items.length === 1 ? '1fr' : '1fr 1fr',
          gap: 12,
        }}
      >
        {items.map(({ title, data }) => (
          <div
            key={title}
            style={{
              padding: 14,
              borderRadius: 16,
              backgroundColor: 'var(--md-sys-color-surface-container-low)',
            }}
          >
            <div className="md-label-large" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              {title}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 6 }}>
              <span className="md-headline-small" style={{ fontWeight: 700, color: 'var(--semantic-green-strong)' }}>
                {data.hitRatePct}%
              </span>
              <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                on target
              </span>
            </div>
            <div className="md-label-medium" style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Flame size={13} style={{ color: 'var(--md-sys-color-primary)' }} />
                Current streak: <strong>{data.currentStreak}d</strong>
              </span>
              <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Longest: <strong>{data.longestStreak}d</strong> ({data.hitCount}/{data.loggedCount} days)
              </span>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
};
