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
import { Scale } from 'lucide-react';
import { Card } from '../../components/m3/Card';
import { SegmentedButton } from '../../components/m3/SegmentedButton';
import { computeWeightTrend } from '../../domain/qol';
import type { DayRating } from '../../domain/types';

type WeightUnit = 'kg' | 'lb';
const WEIGHT_UNIT_KEY = 'daily-tracker-weight-unit-v1';
const LB_PER_KG = 2.2046226218;

function readUnit(): WeightUnit {
  try {
    return localStorage.getItem(WEIGHT_UNIT_KEY) === 'lb' ? 'lb' : 'kg';
  } catch {
    return 'kg';
  }
}

interface WeightTrendCardProps {
  ratings: DayRating[];
}

export const WeightTrendCard: React.FC<WeightTrendCardProps> = ({ ratings }) => {
  const [unit, setUnit] = useState<WeightUnit>(() => readUnit());

  const trend = useMemo(() => computeWeightTrend(ratings, 7), [ratings]);

  const chartData = useMemo(() => {
    const mult = unit === 'lb' ? LB_PER_KG : 1;
    return trend.map((p) => ({
      date: p.date,
      shortDate: p.date.slice(5),
      weight: Math.round(p.weightKg * mult * 10) / 10,
      rollingAvg: Math.round(p.rollingAvgKg * mult * 10) / 10,
    }));
  }, [trend, unit]);

  const summary = useMemo(() => {
    if (chartData.length === 0) return null;
    const latest = chartData[chartData.length - 1];
    const priorIdx = Math.max(0, chartData.length - 8);
    const prior = chartData.length >= 2 ? chartData[priorIdx] : null;
    const delta =
      prior && priorIdx !== chartData.length - 1
        ? Math.round((latest.rollingAvg - prior.rollingAvg) * 10) / 10
        : null;
    return { latestAvg: latest.rollingAvg, delta };
  }, [chartData]);

  const handleUnitChange = (next: WeightUnit) => {
    setUnit(next);
    try {
      localStorage.setItem(WEIGHT_UNIT_KEY, next);
    } catch {
      // ignore
    }
  };

  return (
    <Card variant="filled" padding={18} style={{ marginBottom: 16 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Scale size={18} style={{ color: 'var(--md-sys-color-primary)' }} />
          <div>
            <h3 className="md-title-medium" style={{ margin: 0 }}>
              Weight Trend (7-Day Avg)
            </h3>
            {summary && (
              <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Last 7d avg: <strong>{summary.latestAvg.toFixed(1)} {unit}</strong>
                {summary.delta !== null && (
                  <span>
                    {' '}
                    ({summary.delta > 0 ? '+' : ''}
                    {summary.delta.toFixed(1)} {unit} vs prior)
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <SegmentedButton<WeightUnit>
          compact
          ariaLabel="Weight trend unit"
          value={unit}
          onChange={handleUnitChange}
          options={[
            { value: 'kg', label: 'kg' },
            { value: 'lb', label: 'lb' },
          ]}
        />
      </div>

      {chartData.length < 2 ? (
        <div
          className="md-body-medium"
          style={{
            padding: '24px 16px',
            textAlign: 'center',
            borderRadius: 16,
            backgroundColor: 'var(--md-sys-color-surface-container-low)',
            color: 'var(--md-sys-color-on-surface-variant)',
          }}
        >
          Log at least 2 morning weigh-ins on the Day tab to see your smoothed 7-day weight trend.
        </div>
      ) : (
        <div style={{ width: '100%', height: 210 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--md-sys-color-outline-variant)" opacity={0.5} />
              <XAxis
                dataKey="shortDate"
                tick={{ fill: 'var(--md-sys-color-on-surface-variant)', fontSize: 11 }}
                minTickGap={24}
              />
              <YAxis
                domain={['dataMin - 1', 'dataMax + 1']}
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
                  `${val} ${unit}`,
                  name === 'rollingAvg' ? '7d Avg' : 'Weigh-in',
                ]}
              />
              <Line
                type="monotone"
                dataKey="weight"
                stroke="var(--md-sys-color-outline)"
                strokeWidth={0}
                dot={{ r: 3.5, fill: 'var(--md-sys-color-secondary)' }}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="rollingAvg"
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
