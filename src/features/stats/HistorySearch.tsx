import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Card } from '../../components/m3/Card';
import { formatReadableDate } from '../../domain/dateUtils';
import { searchHistory } from '../../domain/qol';
import type { DayRating, MealEntry } from '../../domain/types';

export interface HistorySearchProps {
  meals: MealEntry[];
  ratings: DayRating[];
  onSelectDate: (date: string) => void;
}

function renderHighlighted(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);
  return (
    <>
      {before}
      <mark
        style={{
          backgroundColor: 'var(--md-sys-color-primary-container)',
          color: 'var(--md-sys-color-on-primary-container)',
          padding: '0 3px',
          borderRadius: 4,
          fontWeight: 600,
        }}
      >
        {match}
      </mark>
      {after}
    </>
  );
}

export const HistorySearch: React.FC<HistorySearchProps> = ({
  meals,
  ratings,
  onSelectDate,
}) => {
  const [query, setQuery] = useState('');

  const results = useMemo(
    () => searchHistory(query, meals, ratings),
    [query, meals, ratings]
  );

  const hasQuery = query.trim().length > 0;

  return (
    <div style={{ marginBottom: 16 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          minHeight: 48,
          padding: '0 8px 0 16px',
          borderRadius: 'var(--md-sys-shape-corner-full)',
          backgroundColor: 'var(--md-sys-color-surface-container-high)',
          border: '1px solid var(--md-sys-color-outline-variant)',
        }}
      >
        <Search size={18} style={{ color: 'var(--md-sys-color-on-surface-variant)', flexShrink: 0 }} />
        <input
          type="search"
          aria-label="Search notes or meals"
          placeholder="Search notes or meals…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{
            flex: 1,
            minHeight: 46,
            border: 'none',
            outline: 'none',
            backgroundColor: 'transparent',
            color: 'var(--md-sys-color-on-surface)',
            fontSize: '0.95rem',
          }}
        />
        {hasQuery && (
          <button
            type="button"
            aria-label="Clear search"
            className="m3-state"
            onClick={() => setQuery('')}
            style={{
              width: 40,
              height: 40,
              borderRadius: 9999,
              border: 'none',
              backgroundColor: 'transparent',
              color: 'var(--md-sys-color-on-surface-variant)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      {hasQuery && (
        <Card variant="filled" padding={12} style={{ marginTop: 10 }}>
          {results.length === 0 ? (
            <div
              className="md-body-medium"
              style={{
                padding: '10px 6px',
                textAlign: 'center',
                color: 'var(--md-sys-color-on-surface-variant)',
              }}
            >
              No matching meals or notes found.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div
                className="md-label-medium"
                style={{
                  padding: '2px 6px 4px',
                  color: 'var(--md-sys-color-on-surface-variant)',
                }}
              >
                {results.length} {results.length === 1 ? 'day' : 'days'} matched
              </div>
              {results.slice(0, 20).map((item) => (
                <button
                  key={item.date}
                  type="button"
                  aria-label={`${item.date} search result`}
                  className="m3-state"
                  onClick={() => onSelectDate(item.date)}
                  style={{
                    width: '100%',
                    minHeight: 48,
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 14,
                    border: 'none',
                    backgroundColor: 'var(--md-sys-color-surface-container-low)',
                    color: 'var(--md-sys-color-on-surface)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span className="md-label-large" style={{ fontWeight: 600 }}>
                      {formatReadableDate(item.date)}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {typeof item.score === 'number' && (
                        <span
                          className="md-label-small"
                          style={{
                            padding: '2px 8px',
                            borderRadius: 9999,
                            backgroundColor: 'var(--md-sys-color-secondary-container)',
                            color: 'var(--md-sys-color-on-secondary-container)',
                            fontWeight: 600,
                          }}
                        >
                          {item.score}/10
                        </span>
                      )}
                      <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                        {item.totalKcal.toLocaleString()} kcal · {item.totalProtein}g P
                      </span>
                    </div>
                  </div>

                  {item.matchedMeals.length > 0 && (
                    <div className="md-body-small" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                      Meals: {renderHighlighted(item.matchedMeals.join(', '), query)}
                    </div>
                  )}

                  {item.matchedNote && (
                    <div
                      className="md-body-small"
                      style={{
                        color: 'var(--md-sys-color-on-surface-variant)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      Note: {renderHighlighted(item.matchedNote, query)}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
