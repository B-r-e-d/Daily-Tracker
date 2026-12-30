import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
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
  monthLegend?: React.ReactNode;
  getCellGrade: (day: DailyStats) => {
    status: GradeStatus | null;
    intensity?: number;
    moodScore?: number;
    customBg?: string;
    customFg?: string;
    weekCustomBg?: string;
    weekShortValue?: string;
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
  monthLegend,
  getCellGrade,
  onSelectDay,
}) => {
  const [zoom, setZoom] = useState<ZoomLevel>('year');
  const [monthIdx, setMonthIdx] = useState(() => new Date().getMonth());
  const [weekAnchor, setWeekAnchor] = useState(() => `${year}-${String(new Date().getMonth() + 1).padStart(2, '0')}-15`);
  const [expandedYear, setExpandedYear] = useState(false);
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
  const allMonthGrids = useMemo(
    () =>
      MONTH_NAMES.map((name, idx) => {
        const dates = getDatesInMonth(year, idx);
        const leadingPad = dates.length > 0 ? (parseDateKey(dates[0]).getDay() + 6) % 7 : 0;
        return { name, idx, dates, leadingPad };
      }),
    [year]
  );

  return (
    <>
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
            {zoom === 'year' && (
              <button
                type="button"
                aria-label="Expand year view"
                className="m3-state"
                onPointerDown={() => triggerTap()}
                onClick={() => setExpandedYear(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  minHeight: 36,
                  padding: '0 10px',
                  borderRadius: 'var(--md-sys-shape-corner-full)',
                  border: '1px solid var(--md-sys-color-outline-variant)',
                  backgroundColor: 'var(--md-sys-color-surface-container-low)',
                  color: 'var(--md-sys-color-on-surface-variant)',
                  fontSize: '0.78rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                <Maximize2 size={14} />
                <span>Expand</span>
              </button>
            )}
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
        {zoom === 'month' && monthLegend && <div style={{ marginBottom: 12 }}>{monthLegend}</div>}

        {/* YEAR VIEW */}
        {zoom === 'year' && (
          <div key="year" className="m3-fade-scale">
            <div
              role="button"
              tabIndex={0}
              aria-label={`Expand ${title} for ${year}`}
              onPointerDown={() => triggerTap()}
              onClick={() => setExpandedYear(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setExpandedYear(true);
                }
              }}
              style={{
                width: '100%',
                overflowX: 'auto',
                padding: '6px 4px',
                borderRadius: 12,
                backgroundColor: 'var(--md-sys-color-surface-container-low)',
                cursor: 'pointer',
                boxSizing: 'border-box',
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateRows: 'repeat(7, 10px)',
                  gridAutoFlow: 'column',
                  gridAutoColumns: '10px',
                  gap: 2.5,
                  width: 'max-content',
                  paddingRight: 4,
                }}
              >
                {orderedYearDays.map((day) => {
                  const cell = getCellGrade(day);
                  return (
                    <span
                      key={day.date}
                      data-year-date={day.date}
                      data-status={cell.status ?? 'empty'}
                      title={`${day.date}${cell.shortValue ? ` · ${cell.shortValue}` : ''}`}
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2.5,
                        backgroundColor: resolveCellBg(cell),
                        opacity: cell.dimmed ? 0.16 : 1,
                        display: 'block',
                        transition: 'opacity 180ms var(--md-sys-motion-easing-emphasized)',
                      }}
                    />
                  );
                })}
              </div>
            </div>
            <div className="md-label-medium" style={{ marginTop: 6, color: 'var(--md-sys-color-on-surface-variant)', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span>Tap grid to expand full year</span>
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
                        backgroundColor: cell.weekCustomBg ?? resolveCellBg(cell),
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
                    <span className="md-title-medium" style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                      {cell.weekShortValue ?? cell.shortValue ?? '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* FULL-SCREEN EXPANDED YEAR HEATMAP MODAL (3x4 mini-calendars, no scrolling) */}
      {expandedYear && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title} ${year} full year view`}
          className="m3-fade-scale"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            backgroundColor: 'var(--md-sys-color-surface)',
            color: 'var(--md-sys-color-on-surface)',
            padding: 'calc(10px + var(--safe-top)) 12px calc(14px + var(--safe-bottom))',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxSizing: 'border-box',
          }}
        >
          {/* Modal Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 10,
              flexShrink: 0,
            }}
          >
            <div>
              <div className="md-title-medium" style={{ fontWeight: 700 }}>
                {title} · {year}
              </div>
              <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Tap any day for full breakdown
              </div>
            </div>
            <button
              type="button"
              aria-label="Close expanded year view"
              className="m3-state"
              onPointerDown={() => triggerTap()}
              onClick={() => setExpandedYear(false)}
              style={{
                width: 40,
                height: 40,
                borderRadius: 9999,
                border: '1px solid var(--md-sys-color-outline-variant)',
                backgroundColor: 'var(--md-sys-color-surface-container-high)',
                color: 'var(--md-sys-color-on-surface)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <X size={20} />
            </button>
          </div>

          {/* 3-column x 4-row mini-calendar grid filling screen without scroll */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(4, minmax(0, 1fr))',
              gap: 8,
            }}
          >
            {allMonthGrids.map((m) => (
              <div
                key={m.name}
                className="m3-amoled-border"
                style={{
                  backgroundColor: 'var(--md-sys-color-surface-container-low)',
                  borderRadius: 12,
                  padding: '6px 6px 5px',
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: 0,
                  overflow: 'hidden',
                }}
              >
                <div
                  className="md-label-medium"
                  style={{
                    fontWeight: 700,
                    marginBottom: 4,
                    color: 'var(--md-sys-color-on-surface)',
                    lineHeight: 1.1,
                    flexShrink: 0,
                  }}
                >
                  {m.name}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                    gap: 2.5,
                    alignContent: 'start',
                    flex: 1,
                    minHeight: 0,
                  }}
                >
                  {Array.from({ length: m.leadingPad }).map((_, i) => (
                    <span key={`pad-${m.idx}-${i}`} />
                  ))}
                  {m.dates.map((dateStr) => {
                    const day = daysByDate.get(dateStr);
                    if (!day) return null;
                    const cell = getCellGrade(day);
                    return (
                      <button
                        key={dateStr}
                        type="button"
                        data-expanded-date={dateStr}
                        aria-label={`${dateStr}${cell.shortValue ? ` ${cell.shortValue}` : ''}`}
                        onPointerDown={() => triggerTap()}
                        onClick={() => onSelectDay(day)}
                        style={{
                          width: '100%',
                          aspectRatio: '1 / 1',
                          padding: 0,
                          border: 'none',
                          borderRadius: 4,
                          backgroundColor: resolveCellBg(cell),
                          opacity: cell.dimmed ? 0.18 : 1,
                          cursor: 'pointer',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
