import React, { useEffect, useMemo, useState } from 'react';
import { Beef, ChevronLeft, ChevronRight, Flame, Footprints, LayoutGrid, Smile } from 'lucide-react';
import { getAllDatesInYear } from '../../domain/dateUtils';
import { DEFAULT_GOAL_CONFIG, getMoodColor, getProgressColor } from '../../domain/goals';
import {
  buildDailyStats,
  computeContinuousMasterProgress,
  computeMoodCorrelation,
  computeRollingTrend,
  computeStreaksAndHitRate,
  type DailyStats,
} from '../../domain/stats';
import type { DayRating, GoalConfig, MealEntry } from '../../domain/types';
import { triggerTap, triggerToggle } from '../../native/feedback';
import { useStorage } from '../../storage/StorageContext';
import { DayDetailSheet } from './DayDetailSheet';
import { HistorySearch } from './HistorySearch';
import { MealSlotBreakdownCard } from './MealSlotBreakdownCard';
import { MoodCorrelationCard } from './MoodCorrelationCard';
import { RollingTrendCard } from './RollingTrendCard';
import { StreaksCard } from './StreaksCard';
import { WeightTrendCard } from './WeightTrendCard';
import { ZoomableHeatmap } from './ZoomableHeatmap';

export type StatsMetric = 'all' | 'calories' | 'protein' | 'steps' | 'mood';

const METRIC_CHIPS: Array<{
  value: StatsMetric;
  label: string;
  icon: React.ReactNode;
}> = [
  { value: 'all', label: 'All', icon: <LayoutGrid size={15} /> },
  { value: 'calories', label: 'Calories', icon: <Flame size={15} /> },
  { value: 'protein', label: 'Protein', icon: <Beef size={15} /> },
  { value: 'steps', label: 'Steps', icon: <Footprints size={15} /> },
  { value: 'mood', label: 'Mood', icon: <Smile size={15} /> },
];

function formatMasterDetailLine(day: DailyStats): string {
  const parts: string[] = [];
  if (typeof day.rating?.score === 'number') {
    parts.push(`${day.rating.score}/10`);
  }
  if (day.hasFood) {
    parts.push(`${day.calories.toLocaleString()} kcal`);
    parts.push(`${day.protein}g`);
  }
  if (typeof day.steps === 'number') {
    parts.push(`${day.steps.toLocaleString()} steps`);
  }
  if (typeof day.rating?.weightKg === 'number') {
    parts.push(`${day.rating.weightKg.toFixed(1)} kg`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Not logged';
}

export const StatsTab: React.FC = () => {
  const storage = useStorage();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [ratings, setRatings] = useState<DayRating[]>([]);
  const [goalConfig, setGoalConfig] = useState<GoalConfig>(DEFAULT_GOAL_CONFIG);
  const [metric, setMetric] = useState<StatsMetric>('all');
  const [selectedDay, setSelectedDay] = useState<DailyStats | null>(null);

  useEffect(() => {
    let active = true;
    const start = `${year}-01-01`;
    const end = `${year}-12-31`;
    Promise.all([
      storage.getMealsInRange(start, end),
      storage.getDayRatingsInRange(start, end),
      storage.getGoalConfig(),
    ]).then(([m, r, cfg]) => {
      if (!active) return;
      setMeals(m);
      setRatings(r);
      setGoalConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, [year, storage]);

  const yearDates = useMemo(() => getAllDatesInYear(year), [year]);
  const dailyStats = useMemo(
    () => buildDailyStats(yearDates, meals, ratings, goalConfig),
    [yearDates, meals, ratings, goalConfig]
  );
  const daysByDate = useMemo(
    () => new Map(dailyStats.map((d) => [d.date, d])),
    [dailyStats]
  );

  const allStreaks = useMemo(() => computeStreaksAndHitRate(dailyStats, 'all'), [dailyStats]);
  const calStreaks = useMemo(() => computeStreaksAndHitRate(dailyStats, 'calories'), [dailyStats]);
  const protStreaks = useMemo(() => computeStreaksAndHitRate(dailyStats, 'protein'), [dailyStats]);
  const stepStreaks = useMemo(() => computeStreaksAndHitRate(dailyStats, 'steps'), [dailyStats]);
  const moodStreaks = useMemo(() => computeStreaksAndHitRate(dailyStats, 'mood'), [dailyStats]);
  const trendPoints = useMemo(() => computeRollingTrend(dailyStats, 7), [dailyStats]);
  const moodCorrelation = useMemo(() => computeMoodCorrelation(dailyStats), [dailyStats]);

  const heatmapTitle =
    metric === 'all'
      ? 'Master Grid'
      : metric === 'calories'
        ? 'Calories Heatmap'
        : metric === 'protein'
          ? 'Protein Heatmap'
          : metric === 'steps'
            ? 'Steps Heatmap'
            : 'Mood Heatmap';

  return (
    <div className="m3-fade-scale">
      {/* Year Selector */}
      <div
        className="m3-amoled-border"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: 'var(--md-sys-color-surface-container)',
          borderRadius: 'var(--md-sys-shape-corner-full)',
          padding: '4px 6px',
          marginBottom: 16,
        }}
      >
        <button
          type="button"
          aria-label="Previous year"
          className="m3-state"
          onPointerDown={() => triggerTap()}
          onClick={() => setYear((y) => y - 1)}
          style={{ width: 44, height: 44, borderRadius: 9999, border: 'none', backgroundColor: 'transparent', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <ChevronLeft size={22} />
        </button>
        <span className="md-title-medium" style={{ fontWeight: 700 }}>
          {year} Overview
        </span>
        <button
          type="button"
          aria-label="Next year"
          className="m3-state"
          onPointerDown={() => triggerTap()}
          onClick={() => setYear((y) => y + 1)}
          style={{ width: 44, height: 44, borderRadius: 9999, border: 'none', backgroundColor: 'transparent', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <ChevronRight size={22} />
        </button>
      </div>

      {/* Quick Search for Notes & Meals */}
      <HistorySearch
        meals={meals}
        ratings={ratings}
        onSelectDate={(d) => {
          const found = daysByDate.get(d);
          if (found) setSelectedDay(found);
        }}
      />

      {/* Scrollable Material 3 Filter Chip Strip */}
      <div
        role="radiogroup"
        aria-label="Stats metric"
        className="m3-chip-strip"
        style={{
          display: 'flex',
          gap: 8,
          overflowX: 'auto',
          scrollbarWidth: 'none',
          padding: '2px 0',
          marginBottom: 14,
        }}
      >
        {METRIC_CHIPS.map((chip) => {
          const selected = metric === chip.value;
          return (
            <button
              key={chip.value}
              type="button"
              role="radio"
              aria-checked={selected}
              className="m3-state"
              onPointerDown={() => {
                if (!selected) triggerToggle();
              }}
              onClick={() => setMetric(chip.value)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                minHeight: 38,
                padding: '0 14px',
                borderRadius: 'var(--md-sys-shape-corner-full)',
                border: selected
                  ? '1px solid transparent'
                  : '1px solid var(--md-sys-color-outline-variant)',
                backgroundColor: selected
                  ? 'var(--md-sys-color-secondary-container)'
                  : 'var(--md-sys-color-surface-container-low)',
                color: selected
                  ? 'var(--md-sys-color-on-secondary-container)'
                  : 'var(--md-sys-color-on-surface-variant)',
                fontSize: '0.85rem',
                fontWeight: selected ? 600 : 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {chip.icon}
              <span>{chip.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Unified Master / Metric Heatmap */}
      <ZoomableHeatmap
        title={heatmapTitle}
        year={year}
        daysByDate={daysByDate}
        orderedYearDays={dailyStats}
        monthLegend={
          metric === 'all' ? (
            <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              Month dots: Mood · Calories · Protein · Steps (outlined = unlogged)
            </div>
          ) : undefined
        }
        getCellGrade={(day) => {
          if (metric === 'all') {
            const continuousRatio = computeContinuousMasterProgress(day);
            return {
              status: day.masterGrade.status,
              intensity:
                day.masterGrade.score !== null ? 0.55 + day.masterGrade.score * 0.4 : 0.75,
              shortValue:
                continuousRatio !== null
                  ? `${Math.round(continuousRatio * 100)}%`
                  : undefined,
              weekShortValue:
                continuousRatio !== null
                  ? `${Math.round(continuousRatio * 100)}%`
                  : undefined,
              weekCustomBg:
                continuousRatio !== null
                  ? getProgressColor(continuousRatio).bg
                  : undefined,
              detailLine: formatMasterDetailLine(day),
              dots: [
                {
                  label: 'Mood',
                  status: day.moodGrade,
                  customColor:
                    typeof day.rating?.score === 'number'
                      ? getMoodColor(day.rating.score).bg
                      : undefined,
                },
                { label: 'Calories', status: day.calorieGrade?.status ?? null },
                { label: 'Protein', status: day.proteinGrade?.status ?? null },
                { label: 'Steps', status: day.stepGrade?.status ?? null },
              ],
            };
          }

          if (metric === 'calories') {
            if (!day.hasFood) return { status: null };
            return {
              status: day.calorieGrade?.status ?? null,
              intensity: day.calorieGrade?.intensity,
              shortValue: `${day.calories}`,
              detailLine: `${day.calories.toLocaleString()} / ${day.calorieGoal.targetCalories.toLocaleString()} kcal (${day.calorieGoal.mode}) · ${day.protein}g P`,
            };
          }

          if (metric === 'protein') {
            if (!day.hasFood) return { status: null };
            return {
              status: day.proteinGrade?.status ?? null,
              intensity: day.proteinGrade?.intensity,
              shortValue: `${day.protein}g`,
              detailLine: `${day.protein}g / ${day.proteinTarget}g protein · ${day.calories.toLocaleString()} kcal`,
            };
          }

          if (metric === 'steps') {
            if (typeof day.steps !== 'number') return { status: null };
            return {
              status: day.stepGrade?.status ?? null,
              intensity: day.stepGrade?.intensity,
              shortValue: day.steps >= 1000 ? `${(day.steps / 1000).toFixed(1)}k` : `${day.steps}`,
              detailLine: `${day.steps.toLocaleString()} / ${day.stepTarget.toLocaleString()} steps`,
            };
          }

          // Mood (10-shade continuous gradient)
          if (typeof day.rating?.score !== 'number') return { status: null };
          return {
            status: day.moodGrade,
            moodScore: day.rating.score,
            shortValue: `${day.rating.score}/10`,
            detailLine: day.rating.note
              ? `${day.rating.score}/10 · ${day.rating.note}`
              : `Rated ${day.rating.score}/10`,
          };
        }}
        onSelectDay={setSelectedDay}
      />

      {/* 2. Streaks & Hit Rate */}
      <StreaksCard
        metric={metric}
        all={allStreaks}
        calories={calStreaks}
        protein={protStreaks}
        steps={stepStreaks}
        mood={moodStreaks}
      />

      {/* 3. 7-Day Rolling Trend */}
      <RollingTrendCard points={trendPoints} selectedMetric={metric} />

      {/* 4. Weight Trend */}
      <WeightTrendCard ratings={ratings} />

      {/* 5. Mood vs Goals Correlation */}
      <MoodCorrelationCard correlation={moodCorrelation} />

      {/* 6. Meal-Slot Calorie Breakdown */}
      <MealSlotBreakdownCard meals={meals} />

      <DayDetailSheet day={selectedDay} onClose={() => setSelectedDay(null)} />
    </div>
  );
};
