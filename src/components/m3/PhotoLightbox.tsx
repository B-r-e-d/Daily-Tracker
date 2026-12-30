import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImageOff, X } from 'lucide-react';
import type { MealSlot } from '../../domain/types';
import { useStorage } from '../../storage/StorageContext';

export interface LightboxPhotoItem {
  photoId: string;
  label: string;
  slot: MealSlot;
  calories: number;
  protein: number;
}

export interface PhotoLightboxProps {
  photos: LightboxPhotoItem[];
  initialIndex: number;
  onClose: () => void;
}

const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  extra: 'Extra / Snacks',
};

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  photos,
  initialIndex,
  onClose,
}) => {
  const storage = useStorage();
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(0, initialIndex), Math.max(0, photos.length - 1))
  );
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const current = photos[index];

  useEffect(() => {
    setIndex(Math.min(Math.max(0, initialIndex), Math.max(0, photos.length - 1)));
  }, [initialIndex, photos.length]);

  useEffect(() => {
    if (!current) return;
    let active = true;
    let objectUrl: string | null = null;
    setMissing(false);
    setUrl(null);
    storage.getPhoto(current.photoId).then((blob) => {
      if (!active) return;
      if (!blob) {
        setMissing(true);
        return;
      }
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [current, storage]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        setIndex((i) => (i > 0 ? i - 1 : photos.length - 1));
      } else if (e.key === 'ArrowRight' && photos.length > 1) {
        setIndex((i) => (i < photos.length - 1 ? i + 1 : 0));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, photos.length]);

  if (!current) return null;

  const goPrev = () => setIndex((i) => (i > 0 ? i - 1 : photos.length - 1));
  const goNext = () => setIndex((i) => (i < photos.length - 1 ? i + 1 : 0));

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartX.current = e.touches[0].clientX;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || photos.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 45) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.label || 'Meal photo viewer'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 140,
        backgroundColor: 'rgba(0, 0, 0, 0.94)',
        color: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '16px 16px calc(24px + env(safe-area-inset-bottom, 0px))',
        animation: 'm3FadeScale 240ms cubic-bezier(0.2, 0, 0, 1)',
      }}
    >
      {/* Top Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="md-label-large" style={{ opacity: 0.85 }}>
          {photos.length > 1 ? `${index + 1} / ${photos.length}` : SLOT_LABELS[current.slot]}
        </span>
        <button
          type="button"
          aria-label="Close photo viewer"
          onClick={onClose}
          style={{
            width: 48,
            height: 48,
            borderRadius: 9999,
            border: 'none',
            backgroundColor: 'rgba(255, 255, 255, 0.14)',
            color: '#ffffff',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={22} />
        </button>
      </div>

      {/* Main Photo Stage */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          padding: '12px 0',
        }}
      >
        {photos.length > 1 && (
          <button
            type="button"
            aria-label="Previous photo"
            onClick={goPrev}
            style={{
              position: 'absolute',
              left: 0,
              width: 48,
              height: 48,
              borderRadius: 9999,
              border: 'none',
              backgroundColor: 'rgba(255, 255, 255, 0.14)',
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              zIndex: 2,
            }}
          >
            <ChevronLeft size={24} />
          </button>
        )}

        {missing ? (
          <div style={{ textAlign: 'center', opacity: 0.8 }}>
            <ImageOff size={40} />
            <div className="md-body-medium" style={{ marginTop: 8 }}>
              Photo not available locally
            </div>
          </div>
        ) : url ? (
          <img
            src={url}
            alt={current.label || 'Meal photo'}
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
              borderRadius: 16,
              userSelect: 'none',
            }}
          />
        ) : (
          <div className="md-body-medium" style={{ opacity: 0.7 }}>
            Loading…
          </div>
        )}

        {photos.length > 1 && (
          <button
            type="button"
            aria-label="Next photo"
            onClick={goNext}
            style={{
              position: 'absolute',
              right: 0,
              width: 48,
              height: 48,
              borderRadius: 9999,
              border: 'none',
              backgroundColor: 'rgba(255, 255, 255, 0.14)',
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              zIndex: 2,
            }}
          >
            <ChevronRight size={24} />
          </button>
        )}
      </div>

      {/* Bottom Caption Overlay */}
      <div
        style={{
          maxWidth: 560,
          width: '100%',
          margin: '0 auto',
          padding: '12px 16px',
          borderRadius: 16,
          backgroundColor: 'rgba(255, 255, 255, 0.12)',
          backdropFilter: 'blur(10px)',
        }}
      >
        <div className="md-title-medium" style={{ color: '#ffffff' }}>
          {current.label || 'Photo meal'}
        </div>
        <div className="md-label-medium" style={{ color: 'rgba(255, 255, 255, 0.85)', marginTop: 2 }}>
          {SLOT_LABELS[current.slot]} · {current.calories.toLocaleString()} kcal · {current.protein}g protein
        </div>
      </div>
    </div>
  );
};
