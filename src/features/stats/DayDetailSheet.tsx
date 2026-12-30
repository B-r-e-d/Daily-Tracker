import React, { useMemo, useState } from 'react';
import { Flame, Beef, Footprints, Scale, Star } from 'lucide-react';
import { BottomSheet } from '../../components/m3/BottomSheet';
import { PhotoLightbox, type LightboxPhotoItem } from '../../components/m3/PhotoLightbox';
import { formatReadableDate } from '../../domain/dateUtils';
import type { DailyStats } from '../../domain/stats';
import { MealPhotoThumb } from '../food/MealPhotoThumb';
import { SLOT_META } from '../food/MealSlotCard';

interface DayDetailSheetProps {
  day: DailyStats | null;
  onClose: () => void;
}

export const DayDetailSheet: React.FC<DayDetailSheetProps> = ({ day, onClose }) => {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const dayPhotos = useMemo<LightboxPhotoItem[]>(() => {
    if (!day) return [];
    return day.meals
      .filter((m): m is typeof m & { photoId: string } => Boolean(m.photoId))
      .map((m) => ({
        photoId: m.photoId,
        label: m.label,
        slot: m.slot,
        calories: m.calories,
        protein: m.protein,
      }));
  }, [day]);

  const openPhoto = (photoId: string) => {
    const idx = dayPhotos.findIndex((p) => p.photoId === photoId);
    if (idx >= 0) setLightboxIdx(idx);
  };

  return (
    <>
      <BottomSheet
        open={Boolean(day)}
        onClose={() => {
          setLightboxIdx(null);
          onClose();
        }}
        title={day ? formatReadableDate(day.date) : ''}
      >
        {day && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Summary Badges (2x2 Grid) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div
                style={{
                  padding: 12,
                  borderRadius: 16,
                  backgroundColor: 'var(--md-sys-color-surface-container)',
                }}
              >
                <div className="md-label-medium" style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--md-sys-color-on-surface-variant)' }}>
                  <Star size={14} /> Mood
                </div>
                <div className="md-title-medium" style={{ marginTop: 4, fontWeight: 700 }}>
                  {typeof day.rating?.score === 'number' ? `${day.rating.score} / 10` : '—'}
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 16,
                  backgroundColor: 'var(--md-sys-color-surface-container)',
                }}
              >
                <div className="md-label-medium" style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--md-sys-color-on-surface-variant)' }}>
                  <Footprints size={14} /> Steps
                </div>
                <div className="md-title-medium" style={{ marginTop: 4, fontWeight: 700 }}>
                  {typeof day.steps === 'number' ? day.steps.toLocaleString() : '—'}
                </div>
                <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                  Target: {day.stepTarget.toLocaleString()}
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 16,
                  backgroundColor: 'var(--md-sys-color-surface-container)',
                }}
              >
                <div className="md-label-medium" style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--md-sys-color-on-surface-variant)' }}>
                  <Flame size={14} /> Calories
                </div>
                <div className="md-title-medium" style={{ marginTop: 4, fontWeight: 700 }}>
                  {day.hasFood ? day.calories.toLocaleString() : '—'}
                </div>
                <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                  Target: {day.calorieGoal.targetCalories.toLocaleString()} ({day.calorieGoal.mode})
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 16,
                  backgroundColor: 'var(--md-sys-color-surface-container)',
                }}
              >
                <div className="md-label-medium" style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--md-sys-color-on-surface-variant)' }}>
                  <Beef size={14} /> Protein
                </div>
                <div className="md-title-medium" style={{ marginTop: 4, fontWeight: 700 }}>
                  {day.hasFood ? `${day.protein}g` : '—'}
                </div>
                <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                  Target: {day.proteinTarget}g
                </div>
              </div>
            </div>

            {typeof day.rating?.weightKg === 'number' && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 14px',
                  borderRadius: 'var(--md-sys-shape-corner-full)',
                  backgroundColor: 'var(--md-sys-color-surface-container)',
                  width: 'fit-content',
                }}
              >
                <Scale size={15} style={{ color: 'var(--md-sys-color-primary)' }} />
                <span className="md-label-large">Weigh-in: {day.rating.weightKg.toFixed(1)} kg</span>
              </div>
            )}

            {/* Note */}
            {day.rating?.note && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 16,
                  backgroundColor: 'var(--md-sys-color-surface-container)',
                }}
              >
                <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)', marginBottom: 4 }}>
                  Daily Note
                </div>
                <div className="md-body-medium" style={{ whiteSpace: 'pre-wrap' }}>
                  {day.rating.note}
                </div>
              </div>
            )}

            {/* Meals */}
            <div>
              <div className="md-title-medium" style={{ marginBottom: 8 }}>
                Meals ({day.meals.length})
              </div>
              {day.meals.length === 0 ? (
                <div className="md-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                  No meals logged on this day.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {day.meals.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 14,
                        backgroundColor: 'var(--md-sys-color-surface-container)',
                      }}
                    >
                      {m.photoId && (
                        <MealPhotoThumb
                          photoId={m.photoId}
                          size={42}
                          onClick={() => openPhoto(m.photoId!)}
                        />
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="md-body-medium" style={{ fontWeight: 600 }}>
                          {m.label || 'Photo meal'}
                        </div>
                        <div className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                          {SLOT_META[m.slot].title} · {m.calories} kcal · {m.protein}g protein
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </BottomSheet>

      {lightboxIdx !== null && dayPhotos.length > 0 && (
        <PhotoLightbox
          photos={dayPhotos}
          initialIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </>
  );
};
