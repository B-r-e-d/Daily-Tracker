import React from 'react';
import { Copy, Plus, Pencil, Trash2 } from 'lucide-react';
import { Card } from '../../components/m3/Card';
import type { MealEntry, MealSlot } from '../../domain/types';
import { MealPhotoThumb } from './MealPhotoThumb';

export const SLOT_META: Record<MealSlot, { title: string; hint: string }> = {
  breakfast: { title: 'Breakfast', hint: 'Morning fuel' },
  lunch: { title: 'Lunch', hint: 'Midday meal' },
  dinner: { title: 'Dinner', hint: 'Evening meal' },
  extra: { title: 'Extra / Snacks', hint: 'Shakes, coffee, snacks' },
};

interface MealSlotCardProps {
  slot: MealSlot;
  meals: MealEntry[];
  yesterdayCount?: number;
  onCopyYesterday?: (slot: MealSlot) => void;
  onPhotoClick?: (photoId: string) => void;
  onAdd: (slot: MealSlot) => void;
  onEdit: (meal: MealEntry) => void;
  onDelete: (meal: MealEntry) => void;
}

export const MealSlotCard: React.FC<MealSlotCardProps> = ({
  slot,
  meals,
  yesterdayCount = 0,
  onCopyYesterday,
  onPhotoClick,
  onAdd,
  onEdit,
  onDelete,
}) => {
  const totalKcal = meals.reduce((sum, m) => sum + m.calories, 0);
  const totalProt = meals.reduce((sum, m) => sum + m.protein, 0);
  const meta = SLOT_META[slot];

  return (
    <Card variant="filled" padding={16} style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div className="md-title-medium">{meta.title}</div>
          <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
            {meals.length === 0
              ? meta.hint
              : `${totalKcal.toLocaleString()} kcal · ${totalProt}g protein`}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {meals.length === 0 && yesterdayCount > 0 && onCopyYesterday && (
            <button
              type="button"
              aria-label={`Copy yesterday's ${meta.title}`}
              className="m3-state"
              onClick={() => onCopyYesterday(slot)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                minHeight: 40,
                padding: '0 12px',
                borderRadius: 'var(--md-sys-shape-corner-full)',
                border: '1px solid var(--md-sys-color-outline-variant)',
                backgroundColor: 'var(--md-sys-color-surface-container-low)',
                color: 'var(--md-sys-color-on-surface-variant)',
                fontWeight: 500,
                fontSize: '0.8rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <Copy size={14} />
              Copy yesterday
            </button>
          )}

          <button
            type="button"
            aria-label={`Add to ${meta.title}`}
            className="m3-state"
            onClick={() => onAdd(slot)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              minHeight: 40,
              padding: '0 14px',
              borderRadius: 'var(--md-sys-shape-corner-full)',
              border: 'none',
              backgroundColor: 'var(--md-sys-color-secondary-container)',
              color: 'var(--md-sys-color-on-secondary-container)',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
            }}
          >
            <Plus size={16} />
            Add
          </button>
        </div>
      </div>

      {meals.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          {meals.map((meal) => (
            <div
              key={meal.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 12px',
                borderRadius: 'var(--md-sys-shape-corner-medium)',
                backgroundColor: 'var(--md-sys-color-surface-container-low)',
              }}
            >
              {meal.photoId && (
                <MealPhotoThumb
                  photoId={meal.photoId}
                  size={46}
                  onClick={onPhotoClick ? () => onPhotoClick(meal.photoId!) : undefined}
                />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  className="md-body-large"
                  style={{
                    fontWeight: 500,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {meal.label || 'Photo meal'}
                </div>
                <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                  {meal.calories.toLocaleString()} kcal ·{' '}
                  <strong style={{ color: 'var(--md-sys-color-primary)' }}>{meal.protein}g protein</strong>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 2 }}>
                <button
                  type="button"
                  aria-label={`Edit ${meal.label || 'meal'}`}
                  className="m3-state"
                  onClick={() => onEdit(meal)}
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
                  }}
                >
                  <Pencil size={17} />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${meal.label || 'meal'}`}
                  className="m3-state"
                  onClick={() => onDelete(meal)}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 9999,
                    border: 'none',
                    backgroundColor: 'transparent',
                    color: 'var(--md-sys-color-error)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};
