import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Card } from '../../components/m3/Card';
import { SegmentedButton } from '../../components/m3/SegmentedButton';
import type { TrendPoint } from '../../domain/stats';
import type { StatsMetric } from './StatsTab';

type ChartMetric = 'calories' | 'protein' | 'steps' | 'mood';

interface RollingTrendCardProps {
  points: TrendPoint[];
  selectedMetric?: StatsMetric;
}

export const RollingTrendCard: React.FC<RollingTrendCardProps> = ({
  points,
  selectedMetric = 'all',
}) => {
  const [localMetric, setLocalMetric] = useState<ChartMetric>('calories');
  const activeMetric: ChartMetric =
    selectedMetric === 'all' ? localMetric : selectedMetric;

  // Show only days from first logged day to last logged day so chart is crisp and readable
  const activePoints = useMemo(() => {
    const hasValue = (p: TrendPoint) => {
      if (activeMetric === 'steps') return p.steps !== null;
      if (activeMetric === 'mood') return p.mood !== null;
      return p.calories !== null;
    };
    const firstIdx = points.findIndex(hasValue);
    if (firstIdx === -1) return [];
    let lastIdx = points.length - 1;
    while (lastIdx > firstIdx && !hasValue(points[lastIdx])) lastIdx--;
    return points.slice(firstIdx, lastIdx + 1);
  }, [points, activeMetric]);

  const dataKey =
    activeMetric === 'calories'
      ? 'rollingCalories'
      : activeMetric === 'protein'
        ? 'rollingProtein'
        : activeMetric === 'steps'
          ? 'rollingSteps'
          : 'rollingMood';
  const targetKey =
    activeMetric === 'calories'
      ? 'calorieTarget'
      : activeMetric === 'protein'
        ? 'proteinTarget'
        : activeMetric === 'steps'
          ? 'stepTarget'
          : 'moodTarget';
  const unit =
    activeMetric === 'calories'
      ? 'kcal'
      : activeMetric === 'protein'
        ? 'g'
        : activeMetric === 'steps'
          ? 'steps'
          : '/ 10';

  return (
    <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 14,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h3 className="md-title-medium" style={{ margin: 0 }}>
            7-Day Rolling Trend
          </h3>
          <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
            {activeMetric === 'mood'
              ? '1–10 rolling mood average (dashed line at 7/10)'
              : 'Dashed line shows active goal (steps on split dates)'}
          </div>
        </div>
        {selectedMetric === 'all' && (
          <SegmentedButton<ChartMetric>
            compact
            ariaLabel="Rolling trend metric"
            value={localMetric}
            onChange={setLocalMetric}
            options={[
              { value: 'calories', label: 'Cal' },
              { value: 'protein', label: 'Prot' },
              { value: 'steps', label: 'Steps' },
              { value: 'mood', label: 'Mood' },
            ]}
          />
        )}
      </div>

      {activePoints.length < 3 ? (
        <div
          className="md-body-medium"
          style={{
            padding: '28px 16px',
            textAlign: 'center',
            borderRadius: 16,
            backgroundColor: 'var(--md-sys-color-surface-container-low)',
            color: 'var(--md-sys-color-on-surface-variant)',
          }}
        >
          {activeMetric === 'steps'
            ? 'Log at least 3 days of steps to see your 7-day rolling trend chart.'
            : activeMetric === 'mood'
              ? 'Rate at least 3 days to see your 7-day rolling mood trend.'
              : 'Log at least 3 days of meals to see your 7-day rolling trend chart.'}
        </div>
      ) : (
        <div style={{ width: '100%', height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={activePoints} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--md-sys-color-outline-variant)" opacity={0.5} />
              <XAxis
                dataKey="shortDate"
                tick={{ fill: 'var(--md-sys-color-on-surface-variant)', fontSize: 11 }}
                minTickGap={24}
              />
              <YAxis
                domain={activeMetric === 'mood' ? [1, 10] : ['auto', 'auto']}
                tick={{ fill: 'var(--md-sys-color-on-surface-variant)', fontSize: 11 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--md-sys-color-surface-container-high)',
                  border: '1px solid var(--md-sys-color-outline-variant)',
                  borderRadius: 12,
                  color: 'var(--md-sys-color-on-surface)',
                }}
                formatter={(val: unknown, name: string) => [
                  `${typeof val === 'number' ? val.toLocaleString() : val} ${unit}`,
                  name === dataKey ? '7d Avg' : 'Target',
                ]}
              />
              <Line
                type="stepAfter"
                dataKey={targetKey}
                stroke="var(--md-sys-color-outline)"
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey={dataKey}
                stroke="var(--md-sys-color-primary)"
                strokeWidth={3}
                dot={false}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
};
