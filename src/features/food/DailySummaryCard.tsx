import React from 'react';
import { Flame, Beef } from 'lucide-react';
import { Card } from '../../components/m3/Card';
import { gradeCalories, gradeProtein } from '../../domain/goals';
import type { CalorieGoal } from '../../domain/types';

interface DailySummaryCardProps {
  calories: number;
  protein: number;
  calorieGoal: CalorieGoal;
  proteinTarget: number;
  tolerancePct: number;
}

function statusColors(status: 'green' | 'amber' | 'red') {
  if (status === 'green') {
    return { bg: 'var(--semantic-green-soft)', fg: 'var(--semantic-green-on)', bar: 'var(--semantic-green-strong)' };
  }
  if (status === 'amber') {
    return { bg: 'var(--semantic-amber-soft)', fg: 'var(--semantic-amber-on)', bar: 'var(--semantic-amber-strong)' };
  }
  return { bg: 'var(--semantic-red-soft)', fg: 'var(--semantic-red-on)', bar: 'var(--semantic-red-strong)' };
}

export const DailySummaryCard: React.FC<DailySummaryCardProps> = ({
  calories,
  protein,
  calorieGoal,
  proteinTarget,
  tolerancePct,
}) => {
  const calGrade = calories > 0 ? gradeCalories(calories, calorieGoal, tolerancePct) : null;
  const protGrade = protein > 0 ? gradeProtein(protein, proteinTarget, tolerancePct) : null;

  const calPct = Math.min(100, Math.round((calories / Math.max(1, calorieGoal.targetCalories)) * 100));
  const protPct = Math.min(100, Math.round((protein / Math.max(1, proteinTarget)) * 100));

  const calColors = calGrade ? statusColors(calGrade.status) : null;
  const protColors = protGrade ? statusColors(protGrade.status) : null;

  return (
    <Card variant="filled" padding={20} style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <span className="md-title-medium">Daily Totals</span>
        <span
          className="md-label-medium"
          style={{
            padding: '4px 12px',
            borderRadius: 'var(--md-sys-shape-corner-full)',
            backgroundColor: 'var(--md-sys-color-primary-container)',
            color: 'var(--md-sys-color-on-primary-container)',
            textTransform: 'uppercase',
            fontWeight: 600,
          }}
        >
          {calorieGoal.mode === 'cut' ? 'Cut Mode' : 'Bulk Mode'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {/* Calories */}
        <div
          style={{
            backgroundColor: 'var(--md-sys-color-surface-container-low)',
            borderRadius: 'var(--md-sys-shape-corner-medium)',
            padding: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--md-sys-color-on-surface-variant)' }}>
            <Flame size={16} />
            <span className="md-label-large">Calories</span>
          </div>
          <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 4 }}>
            <span className="md-headline-small" style={{ fontWeight: 700 }}>
              {calories.toLocaleString()}
            </span>
            <span className="md-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              / {calorieGoal.targetCalories.toLocaleString()}
            </span>
          </div>
          <div
            style={{
              marginTop: 10,
              height: 8,
              borderRadius: 9999,
              backgroundColor: 'var(--md-sys-color-surface-container-highest)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${calPct}%`,
                height: '100%',
                borderRadius: 9999,
                backgroundColor: calColors ? calColors.bar : 'var(--md-sys-color-primary)',
                transition: 'width 300ms var(--md-sys-motion-easing-emphasized)',
              }}
            />
          </div>
          <div className="md-label-medium" style={{ marginTop: 6, color: 'var(--md-sys-color-on-surface-variant)' }}>
            {calories <= calorieGoal.targetCalories
              ? `${(calorieGoal.targetCalories - calories).toLocaleString()} kcal left`
              : `${(calories - calorieGoal.targetCalories).toLocaleString()} kcal over`}
          </div>
        </div>

        {/* Protein */}
        <div
          style={{
            backgroundColor: 'var(--md-sys-color-surface-container-low)',
            borderRadius: 'var(--md-sys-shape-corner-medium)',
            padding: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--md-sys-color-on-surface-variant)' }}>
            <Beef size={16} />
            <span className="md-label-large">Protein</span>
          </div>
          <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 4 }}>
            <span className="md-headline-small" style={{ fontWeight: 700 }}>
              {protein}g
            </span>
            <span className="md-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              / {proteinTarget}g
            </span>
          </div>
          <div
            style={{
              marginTop: 10,
              height: 8,
              borderRadius: 9999,
              backgroundColor: 'var(--md-sys-color-surface-container-highest)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${protPct}%`,
                height: '100%',
                borderRadius: 9999,
                backgroundColor: protColors ? protColors.bar : 'var(--md-sys-color-tertiary)',
                transition: 'width 300ms var(--md-sys-motion-easing-emphasized)',
              }}
            />
          </div>
          <div className="md-label-medium" style={{ marginTop: 6, color: 'var(--md-sys-color-on-surface-variant)' }}>
            {protein >= proteinTarget ? 'Target hit' : `${proteinTarget - protein}g to go`}
          </div>
        </div>
      </div>
    </Card>
  );
};
