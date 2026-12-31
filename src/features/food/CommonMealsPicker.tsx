import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Search, Sparkles, Star } from 'lucide-react';
import {
  buildCommonMeals,
  loadPinnedMealKeys,
  togglePinnedMealKey,
  type CommonMealGroup,
  type CommonMealSort,
} from '../../domain/commonMeals';
import type { MealEntry, MealSlot } from '../../domain/types';
import { triggerTap } from '../../native/feedback';

interface CommonMealsPickerProps {
  meals: MealEntry[];
  activeSlot: MealSlot;
  onSelect: (group: CommonMealGroup) => void;
}

const SORT_OPTIONS: Array<{ id: CommonMealSort; label: string }> = [
  { id: 'most_used', label: 'Most used' },
  { id: 'recent', label: 'Recent' },
  { id: 'high_protein', label: 'High protein' },
  { id: 'low_cal', label: 'Low cal' },
];

export const CommonMealsPicker: React.FC<CommonMealsPickerProps> = ({
  meals,
  activeSlot,
  onSelect,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [sort, setSort] = useState<CommonMealSort>('most_used');
  const [query, setQuery] = useState('');
  const [pinnedKeys, setPinnedKeys] = useState<Set<string>>(() => loadPinnedMealKeys());

  const totalCount = useMemo(
    () =>
      buildCommonMeals(meals, {
        activeSlot,
        sort: 'most_used',
        pinnedKeys,
      }).length,
    [meals, activeSlot, pinnedKeys]
  );

  const visibleGroups = useMemo(
    () =>
      buildCommonMeals(meals, {
        activeSlot,
        sort,
        pinnedKeys,
        query,
      }),
    [meals, activeSlot, sort, pinnedKeys, query]
  );

  if (totalCount === 0) return null;

  const handleTogglePin = (e: React.MouseEvent, key: string) => {
    e.stopPropagation();
    triggerTap();
    setPinnedKeys(togglePinnedMealKey(key));
  };

  return (
    <div
      style={{
        borderRadius: 'var(--md-sys-shape-corner-medium)',
        border: '1px solid var(--md-sys-color-outline-variant)',
        backgroundColor: 'var(--md-sys-color-surface-container-low)',
        overflow: 'hidden',
      }}
    >
      <button
        type="button"
        aria-expanded={expanded}
        onPointerDown={() => triggerTap()}
        onClick={() => setExpanded((prev) => !prev)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '12px 14px',
          border: 'none',
          backgroundColor: 'transparent',
          color: 'var(--md-sys-color-on-surface)',
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <span
          className="md-label-large"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}
        >
          <Sparkles size={16} style={{ color: 'var(--md-sys-color-primary)', flexShrink: 0 }} />
          Common Meals
          <span
            className="md-label-medium"
            style={{
              padding: '2px 8px',
              borderRadius: 9999,
              backgroundColor: 'var(--md-sys-color-surface-container-highest)',
              color: 'var(--md-sys-color-on-surface-variant)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {totalCount}
          </span>
        </span>
        {expanded ? (
          <ChevronUp size={18} style={{ color: 'var(--md-sys-color-on-surface-variant)', flexShrink: 0 }} />
        ) : (
          <ChevronDown size={18} style={{ color: 'var(--md-sys-color-on-surface-variant)', flexShrink: 0 }} />
        )}
      </button>

      {expanded && (
        <div
          style={{
            padding: '0 12px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            borderTop: '1px solid var(--md-sys-color-outline-variant)',
          }}
        >
          {/* Search box */}
          <div style={{ position: 'relative', marginTop: 10 }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--md-sys-color-on-surface-variant)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter meals (e.g. dal, rice, paneer)..."
              aria-label="Filter common meals"
              style={{
                width: '100%',
                minHeight: 40,
                padding: '0 12px 0 34px',
                borderRadius: 10,
                border: '1px solid var(--md-sys-color-outline-variant)',
                backgroundColor: 'var(--md-sys-color-surface)',
                color: 'var(--md-sys-color-on-surface)',
                fontSize: '0.9rem',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {/* 4 Sort pills */}
          <div
            role="tablist"
            aria-label="Sort common meals"
            style={{
              display: 'flex',
              gap: 6,
              overflowX: 'auto',
              scrollbarWidth: 'none',
              paddingBottom: 2,
            }}
          >
            {SORT_OPTIONS.map((opt) => {
              const active = sort === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onPointerDown={() => triggerTap()}
                  onClick={() => setSort(opt.id)}
                  className="md-label-medium"
                  style={{
                    padding: '6px 12px',
                    borderRadius: 9999,
                    border: active
                      ? '1px solid var(--md-sys-color-primary)'
                      : '1px solid var(--md-sys-color-outline-variant)',
                    backgroundColor: active
                      ? 'var(--md-sys-color-primary-container)'
                      : 'var(--md-sys-color-surface)',
                    color: active
                      ? 'var(--md-sys-color-on-primary-container)'
                      : 'var(--md-sys-color-on-surface-variant)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Vertical meal rows */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              maxHeight: 220,
              overflowY: 'auto',
            }}
          >
            {visibleGroups.length === 0 ? (
              <div
                className="md-body-medium"
                style={{
                  padding: '12px 8px',
                  textAlign: 'center',
                  color: 'var(--md-sys-color-on-surface-variant)',
                }}
              >
                No matching meals found.
              </div>
            ) : (
              visibleGroups.map((group) => (
                <div
                  key={group.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    borderRadius: 12,
                    backgroundColor: 'var(--md-sys-color-surface)',
                    border: '1px solid var(--md-sys-color-outline-variant)',
                    padding: '6px 8px 6px 12px',
                  }}
                >
                  <button
                    type="button"
                    onPointerDown={() => triggerTap()}
                    onClick={() => {
                      onSelect(group);
                      setExpanded(false);
                    }}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      border: 'none',
                      backgroundColor: 'transparent',
                      color: 'var(--md-sys-color-on-surface)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      padding: '4px 0',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        minWidth: 0,
                      }}
                    >
                      <span
                        className="md-label-large"
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {group.label}
                      </span>
                      <span
                        className="md-label-medium"
                        style={{
                          padding: '1px 6px',
                          borderRadius: 9999,
                          backgroundColor: 'var(--md-sys-color-surface-container-highest)',
                          color: 'var(--md-sys-color-on-surface-variant)',
                          fontSize: '0.72rem',
                          flexShrink: 0,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        ×{group.count}
                      </span>
                    </div>
                    <span
                      className="md-label-medium"
                      style={{
                        color: 'var(--md-sys-color-on-surface-variant)',
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {group.calories} kcal · {group.protein}g protein
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-label={group.pinned ? `Unpin ${group.label}` : `Pin ${group.label}`}
                    onClick={(e) => handleTogglePin(e, group.key)}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 9999,
                      border: 'none',
                      backgroundColor: 'transparent',
                      color: group.pinned ? '#FACC15' : 'var(--md-sys-color-on-surface-variant)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <Star size={17} fill={group.pinned ? '#FACC15' : 'none'} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
