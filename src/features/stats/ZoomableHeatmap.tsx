import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Card } from '../../components/m3/Card';
import { SegmentedButton } from '../../components/m3/SegmentedButton';
import { getDatesInMonth, getWeekDates, parseDateKey, shiftDateKey } from '../../domain/dateUtils';
import { getMoodColor } from '../../domain/goals';
import type { DailyStats } from '../../domain/stats';
import type { GradeStatus } from '../../domain/types';
import { triggerTap } from '../../native/feedback';

export type ZoomLevel = 'year' | 'month' | 'week';

export interface PillarDot {
  label: string;
  status: GradeStatus | null;
  customColor?: string;
}

interface ZoomableHeatmapProps {
  title: string;
  year: number;
  daysByDate: Map<string, DailyStats>;
  orderedYearDays: DailyStats[];
  headerExtra?: React.ReactNode;
  filterRow?: React.ReactNode;
  getCellGrade: (day: DailyStats) => {
    status: GradeStatus | null;
    intensity?: number;
    moodScore?: number;
    customBg?: string;
    customFg?: string;
    dimmed?: boolean;
    shortValue?: string;
    detailLine?: string;
    dots?: PillarDot[];
  };
  onSelectDay: (day: DailyStats) => void;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ZOOM_ORDER: ZoomLevel[] = ['year', 'month', 'week'];

function semanticColor(status: GradeStatus | null, intensity = 0.75): string {
  if (!status) return 'var(--semantic-empty)';
  if (status === 'green') {
    return intensity > 0.8 ? 'var(--semantic-green-strong)' : intensity > 0.55 ? 'var(--semantic-green-mid)' : 'var(--semantic-green-soft)';
  }
  if (status === 'amber') {
    return intensity > 0.75 ? 'var(--semantic-amber-strong)' : intensity > 0.5 ? 'var(--semantic-amber-mid)' : 'var(--semantic-amber-soft)';
  }
  return intensity > 0.75 ? 'var(--semantic-red-strong)' : intensity > 0.55 ? 'var(--semantic-red-mid)' : 'var(--semantic-red-soft)';
}

function resolveCellBg(cell: {
  status: GradeStatus | null;
  intensity?: number;
  moodScore?: number;
  customBg?: string;
}): string {
  if (cell.customBg) return cell.customBg;
  if (typeof cell.moodScore === 'number') return getMoodColor(cell.moodScore).bg;
  return semanticColor(cell.status, cell.intensity);
}

function resolveCellFg(cell: {
  status: GradeStatus | null;
  moodScore?: number;
  customFg?: string;
}): string {
  if (cell.customFg) return cell.customFg;
  if (typeof cell.moodScore === 'number') return getMoodColor(cell.moodScore).fg;
  return cell.status ? '#ffffff' : 'var(--md-sys-color-on-surface-variant)';
}

function touchDistance(t1: React.Touch, t2: React.Touch): number {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

export const ZoomableHeatmap: React.FC<ZoomableHeatmapProps> = ({
  title,
  year,
  daysByDate,
  orderedYearDays,
  headerExtra,
  filterRow,
  getCellGrade,
  onSelectDay,
}) => {
  const [zoom, setZoom] = useState<ZoomLevel>('year');
  const [monthIdx, setMonthIdx] = useState(() => new Date().getMonth());
  const [weekAnchor, setWeekAnchor] = useState(() => `${year}-${String(new Date().getMonth() + 1).padStart(2, '0')}-15`);
  const pinchStartDist = useRef<number | null>(null);
  const pinchHandled = useRef(false);

  // Two-finger pinch-to-zoom ONLY — single-finger vertical scrolling never triggers zoom
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinchStartDist.current = touchDistance(e.touches[0], e.touches[1]);
      pinchHandled.current = false;
    } else {
      pinchStartDist.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length !== 2 || pinchStartDist.current === null || pinchHandled.current) return;
    const dist = touchDistance(e.touches[0], e.touches[1]);
    const delta = dist - pinchStartDist.current;
    if (Math.abs(delta) > 48) {
      pinchHandled.current = true;
      const idx = ZOOM_ORDER.indexOf(zoom);
      if (delta > 0 && idx < ZOOM_ORDER.length - 1) {
        setZoom(ZOOM_ORDER[idx + 1]);
      } else if (delta < 0 && idx > 0) {
        setZoom(ZOOM_ORDER[idx - 1]);
      }
    }
  };

  const handleTouchEnd = () => {
    pinchStartDist.current = null;
    pinchHandled.current = false;
  };

  const monthDates = useMemo(() => getDatesInMonth(year, monthIdx), [year, monthIdx]);
  const weekDates = useMemo(() => getWeekDates(weekAnchor), [weekAnchor]);

  return (
    <Card
      variant="filled"
      padding={18}
      style={{ marginBottom: 16 }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Header Row */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
        <h3 className="md-title-medium" style={{ margin: 0 }}>
          {title}
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {headerExtra}
          <SegmentedButton<ZoomLevel>
            compact
            ariaLabel={`${title} zoom level`}
            value={zoom}
            onChange={setZoom}
            options={[
              { value: 'year', label: 'Year' },
              { value: 'month', label: 'Month' },
              { value: 'week', label: 'Week' },
            ]}
          />
        </div>
      </div>

      {filterRow && <div style={{ marginBottom: 12 }}>{filterRow}</div>}

      {/* YEAR VIEW */}
      {zoom === 'year' && (
        <div key="year" className="m3-fade-scale">
          <div
            style={{
              overflowX: 'auto',
              paddingBottom: 6,
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateRows: 'repeat(7, 11px)',
                gridAutoFlow: 'column',
                gridAutoColumns: '11px',
                gap: 3,
                width: 'max-content',
              }}
            >
              {orderedYearDays.map((day) => {
                const cell = getCellGrade(day);
                return (
                  <button
                    key={day.date}
                    type="button"
                    data-year-date={day.date}
                    data-status={cell.status ?? 'empty'}
                    title={`${day.date}${cell.shortValue ? ` · ${cell.shortValue}` : ''}`}
                    onPointerDown={() => triggerTap()}
                    onClick={() => onSelectDay(day)}
                    style={{
                      width: 11,
                      height: 11,
                      padding: 0,
                      border: 'none',
                      borderRadius: 3,
                      backgroundColor: resolveCellBg(cell),
                      opacity: cell.dimmed ? 0.16 : 1,
                      cursor: 'pointer',
                      transition: 'opacity 180ms var(--md-sys-motion-easing-emphasized)',
                    }}
                  />
                );
              })}
            </div>
          </div>
          <div className="md-label-medium" style={{ marginTop: 6, color: 'var(--md-sys-color-on-surface-variant)', display: 'flex', justifyContent: 'space-between' }}>
            <span>Tap any square for details</span>
            <span>Pinch or switch to Month / Week</span>
          </div>
        </div>
      )}

      {/* MONTH VIEW */}
      {zoom === 'month' && (
        <div key={`month-${monthIdx}`} className="m3-fade-scale">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <button
              type="button"
              aria-label="Previous month"
              className="m3-state"
              onPointerDown={() => triggerTap()}
              onClick={() => setMonthIdx((m) => (m === 0 ? 11 : m - 1))}
              style={{ width: 38, height: 38, borderRadius: 9999, border: 'none', backgroundColor: 'var(--md-sys-color-surface-container-high)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <ChevronLeft size={18} />
            </button>
            <span className="md-title-medium">
              {MONTH_NAMES[monthIdx]} {year}
            </span>
            <button
              type="button"
              aria-label="Next month"
              className="m3-state"
              onPointerDown={() => triggerTap()}
              onClick={() => setMonthIdx((m) => (m === 11 ? 0 : m + 1))}
              style={{ width: 38, height: 38, borderRadius: 9999, border: 'none', backgroundColor: 'var(--md-sys-color-surface-container-high)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <div key={i} className="md-label-medium" style={{ textAlign: 'center', color: 'var(--md-sys-color-on-surface-variant)' }}>
                {d}
              </div>
            ))}
            {/* Leading offset so Mon=0 */}
            {Array.from({ length: (parseDateKey(monthDates[0]).getDay() + 6) % 7 }).map((_, i) => (
              <div key={`pad-${i}`} />
            ))}
            {monthDates.map((dateStr) => {
              const day = daysByDate.get(dateStr);
              if (!day) return null;
              const cell = getCellGrade(day);
              const dayNum = Number(dateStr.slice(-2));
              const hasDots = Array.isArray(cell.dots) && cell.dots.length > 0;

              if (hasDots) {
                return (
                  <button
                    key={dateStr}
                    type="button"
                    data-month-date={dateStr}
                    onPointerDown={() => triggerTap()}
                    onClick={() => onSelectDay(day)}
                    style={{
                      minHeight: 54,
                      padding: '5px 3px',
                      borderRadius: 12,
                      border: '1px solid var(--md-sys-color-outline-variant)',
                      backgroundColor: 'var(--md-sys-color-surface-container-low)',
                      color: 'var(--md-sys-color-on-surface)',
                      opacity: cell.dimmed ? 0.25 : 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', fontWeight: 600 }}>{dayNum}</span>
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                      {cell.dots!.map((dot) => {
                        const dotBg = dot.customColor
                          ? dot.customColor
                          : dot.status
                            ? semanticColor(dot.status, 0.85)
                            : 'transparent';
                        return (
                          <span
                            key={dot.label}
                            data-pillar-dot={dot.label}
                            data-pillar-status={dot.status ?? 'unlogged'}
                            title={`${dot.label}: ${dot.status ?? 'not logged'}`}
                            style={{
                              width: 7,
                              height: 7,
                              borderRadius: 9999,
                              backgroundColor: dotBg,
                              border: dot.status ? 'none' : '1.5px solid var(--md-sys-color-outline-variant)',
                              boxSizing: 'border-box',
                              display: 'inline-block',
                            }}
                          />
                        );
                      })}
                    </span>
                  </button>
                );
              }

              return (
                <button
                  key={dateStr}
                  type="button"
                  data-month-date={dateStr}
                  onPointerDown={() => triggerTap()}
                  onClick={() => onSelectDay(day)}
                  style={{
                    minHeight: 50,
                    padding: '4px 2px',
                    borderRadius: 12,
                    border: 'none',
                    backgroundColor: resolveCellBg(cell),
                    color: resolveCellFg(cell),
                    opacity: cell.dimmed ? 0.2 : 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 2,
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ fontSize: '0.72rem', fontWeight: 600 }}>{dayNum}</span>
                  <span style={{ fontSize: '0.68rem', fontWeight: 500, opacity: 0.92 }}>
                    {cell.shortValue || '·'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {zoom === 'week' && (
        <div key={`week-${weekAnchor}`} className="m3-fade-scale">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <button
              type="button"
              aria-label="Previous week"
              className="m3-state"
              onPointerDown={() => triggerTap()}
              onClick={() => setWeekAnchor((a) => shiftDateKey(a, -7))}
              style={{ width: 38, height: 38, borderRadius: 9999, border: 'none', backgroundColor: 'var(--md-sys-color-surface-container-high)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <ChevronLeft size={18} />
            </button>
            <span className="md-label-large">
              {weekDates[0]} – {weekDates[6]}
            </span>
            <button
              type="button"
              aria-label="Next week"
              className="m3-state"
              onPointerDown={() => triggerTap()}
              onClick={() => setWeekAnchor((a) => shiftDateKey(a, 7))}
              style={{ width: 38, height: 38, borderRadius: 9999, border: 'none', backgroundColor: 'var(--md-sys-color-surface-container-high)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {weekDates.map((dateStr) => {
              const day = daysByDate.get(dateStr);
              if (!day) return null;
              const cell = getCellGrade(day);
              return (
                <button
                  key={dateStr}
                  type="button"
                  className="m3-state"
                  onPointerDown={() => triggerTap()}
                  onClick={() => onSelectDay(day)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    width: '100%',
                    textAlign: 'left',
                    padding: '10px 14px',
                    borderRadius: 14,
                    border: 'none',
                    backgroundColor: 'var(--md-sys-color-surface-container-low)',
                    opacity: cell.dimmed ? 0.35 : 1,
                    cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      width: 14,
                      height: 36,
                      borderRadius: 9999,
                      backgroundColor: resolveCellBg(cell),
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="md-label-large">
                      {parseDateKey(dateStr).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </div>
                    <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {cell.detailLine || 'Not logged'}
                    </div>
                  </div>
                  <span className="md-title-medium" style={{ fontWeight: 700 }}>
                    {cell.shortValue || '—'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
};
