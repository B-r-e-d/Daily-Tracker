import React from 'react';
import { Sparkles } from 'lucide-react';
import { Card } from '../../components/m3/Card';
import type { MoodCorrelation } from '../../domain/stats';

interface MoodCorrelationCardProps {
  correlation: MoodCorrelation;
}

export const MoodCorrelationCard: React.FC<MoodCorrelationCardProps> = ({ correlation }) => {
  const pillars = [
    {
      title: 'Calories',
      hit: correlation.calHitAvg,
      miss: correlation.calMissAvg,
    },
    {
      title: 'Protein',
      hit: correlation.protHitAvg,
      miss: correlation.protMissAvg,
    },
    {
      title: 'Steps',
      hit: correlation.stepHitAvg,
      miss: correlation.stepMissAvg,
    },
  ];

  return (
    <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <Sparkles size={18} style={{ color: 'var(--md-sys-color-primary)' }} />
        <h3 className="md-title-medium" style={{ margin: 0 }}>
          Mood vs. Goals
        </h3>
      </div>

      {correlation.sampleCount < 3 ? (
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
          Log meals or steps alongside day ratings for at least 3 days to uncover mood vs. goal patterns.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
          {pillars.map(({ title, hit, miss }) => (
            <div
              key={title}
              style={{
                padding: 14,
                borderRadius: 16,
                backgroundColor: 'var(--md-sys-color-surface-container-low)',
              }}
            >
              <div className="md-label-large" style={{ marginBottom: 8 }}>
                {title}
              </div>
              <div className="md-body-medium" style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>Hit</span>
                <strong style={{ color: 'var(--semantic-green-strong)' }}>
                  {hit !== null ? `${hit} / 10` : '—'}
                </strong>
              </div>
              <div className="md-body-medium" style={{ display: 'flex', justifyContent: 'space-between', gap: 6, marginTop: 4 }}>
                <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>Missed</span>
                <strong>{miss !== null ? `${miss} / 10` : '—'}</strong>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};
