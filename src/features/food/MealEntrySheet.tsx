import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, History, Trash2 } from 'lucide-react';
import { BottomSheet } from '../../components/m3/BottomSheet';
import { FilledButton, TonalButton } from '../../components/m3/Button';
import { Chip } from '../../components/m3/Chip';
import { Slider } from '../../components/m3/Slider';
import { getRecentMeals } from '../../domain/qol';
import type { MealEntry, MealSlot } from '../../domain/types';

export interface MealDraft {
  id?: string;
  date: string;
  slot: MealSlot;
  label: string;
  photoId?: string;
  calories: number;
  protein: number;
  createdAt?: string;
}

interface MealEntrySheetProps {
  open: boolean;
  date: string;
  initialSlot: MealSlot;
  editingMeal?: MealEntry | null;
  recentMeals?: MealEntry[];
  currentDayCalories: number;
  currentDayProtein: number;
  onClose: () => void;
  onSave: (draft: MealDraft, newPhotoFile: File | null) => Promise<void>;
}

const SLOTS: Array<{ id: MealSlot; label: string }> = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'extra', label: 'Extra' },
];

export const MealEntrySheet: React.FC<MealEntrySheetProps> = ({
  open,
  date,
  initialSlot,
  editingMeal,
  recentMeals = [],
  currentDayCalories,
  currentDayProtein,
  onClose,
  onSave,
}) => {
  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [label, setLabel] = useState('');
  const [calories, setCalories] = useState(0);
  const [protein, setProtein] = useState(0);
  const [proteinConfirmed, setProteinConfirmed] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [existingPhotoId, setExistingPhotoId] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (editingMeal) {
      setSlot(editingMeal.slot);
      setLabel(editingMeal.label);
      setCalories(editingMeal.calories);
      setProtein(editingMeal.protein);
      setProteinConfirmed(true);
      setExistingPhotoId(editingMeal.photoId);
      setPhotoFile(null);
      setPhotoPreviewUrl(null);
    } else {
      setSlot(initialSlot);
      setLabel('');
      setCalories(0);
      setProtein(0);
      setProteinConfirmed(false);
      setExistingPhotoId(undefined);
      setPhotoFile(null);
      setPhotoPreviewUrl(null);
    }
  }, [open, editingMeal, initialSlot]);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  const suggestedRecents = useMemo(
    () => (editingMeal ? [] : getRecentMeals(recentMeals, slot, 8)),
    [editingMeal, recentMeals, slot]
  );

  const hasContent = label.trim().length > 0 || Boolean(photoFile) || Boolean(existingPhotoId);
  const hasProtein = protein > 0 || proteinConfirmed;
  const canSave = hasContent && hasProtein && !saving;

  const baseCal = editingMeal ? currentDayCalories - editingMeal.calories : currentDayCalories;
  const baseProt = editingMeal ? currentDayProtein - editingMeal.protein : currentDayProtein;
  const nextCal = baseCal + calories;
  const nextProt = baseProt + protein;

  const handlePickRecent = (meal: MealEntry) => {
    setLabel(meal.label);
    setCalories(meal.calories);
    setProtein(meal.protein);
    setProteinConfirmed(true);
    setExistingPhotoId(undefined);
    setPhotoFile(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave(
        {
          id: editingMeal?.id,
          date,
          slot,
          label: label.trim(),
          photoId: existingPhotoId,
          calories,
          protein,
          createdAt: editingMeal?.createdAt,
        },
        photoFile
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} title={editingMeal ? 'Edit Meal' : 'Log Food'}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Slot Chips */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {SLOTS.map((s) => (
            <Chip key={s.id} selected={slot === s.id} onClick={() => setSlot(s.id)}>
              {s.label}
            </Chip>
          ))}
        </div>

        {/* Recent Meals Strip (Create mode only) */}
        {!editingMeal && suggestedRecents.length > 0 && (
          <div>
            <div
              className="md-label-medium"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                color: 'var(--md-sys-color-on-surface-variant)',
                marginBottom: 8,
              }}
            >
              <History size={14} />
              Recent meals
            </div>
            <div
              style={{
                display: 'flex',
                gap: 8,
                overflowX: 'auto',
                paddingBottom: 4,
              }}
            >
              {suggestedRecents.map((m) => (
                <Chip key={m.id} onClick={() => handlePickRecent(m)}>
                  {m.label} · {m.calories} kcal · {m.protein}g
                </Chip>
              ))}
            </div>
          </div>
        )}

        {/* Text + Photo row */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
          <input
            type="text"
            placeholder="What did you eat?"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            style={{
              flex: 1,
              minHeight: 52,
              padding: '0 16px',
              borderRadius: 'var(--md-sys-shape-corner-medium)',
              border: '1px solid var(--md-sys-color-outline)',
              backgroundColor: 'var(--md-sys-color-surface)',
              color: 'var(--md-sys-color-on-surface)',
              fontSize: '1rem',
            }}
          />
          <TonalButton
            type="button"
            icon={<Camera size={18} />}
            onClick={() => fileInputRef.current?.click()}
            style={{ padding: '0 16px', borderRadius: 'var(--md-sys-shape-corner-medium)' }}
          >
            Photo
          </TonalButton>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setPhotoFile(f);
                setExistingPhotoId(undefined);
              }
            }}
          />
        </div>

        {photoPreviewUrl && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src={photoPreviewUrl}
              alt="Selected meal preview"
              style={{ width: 64, height: 64, borderRadius: 14, objectFit: 'cover' }}
            />
            <span className="md-body-medium" style={{ flex: 1, color: 'var(--md-sys-color-on-surface-variant)' }}>
              Photo ready (compressed on save)
            </span>
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() => setPhotoFile(null)}
              style={{
                width: 40,
                height: 40,
                borderRadius: 9999,
                border: 'none',
                backgroundColor: 'transparent',
                color: 'var(--md-sys-color-error)',
                cursor: 'pointer',
              }}
            >
              <Trash2 size={18} />
            </button>
          </div>
        )}

        {/* Calories Slider */}
        <Slider
          label="Calories"
          value={calories}
          min={0}
          max={1500}
          step={10}
          unit="kcal"
          onChange={setCalories}
        />

        {/* Protein Slider (Mandatory) */}
        <div>
          <Slider
            label="Protein"
            value={protein}
            min={0}
            max={100}
            step={1}
            unit="g"
            requiredBadge="Required"
            onChange={(val) => {
              setProtein(val);
              if (val > 0) setProteinConfirmed(true);
            }}
          />
          {protein === 0 && (
            <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span className="md-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                Slide to set protein, or confirm 0g for drinks/snacks
              </span>
              <Chip
                selected={proteinConfirmed}
                icon={proteinConfirmed ? <Check size={14} /> : undefined}
                onClick={() => setProteinConfirmed((prev) => !prev)}
              >
                Confirm 0g protein
              </Chip>
            </div>
          )}
        </div>

        {/* Live Daily Total Preview */}
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--md-sys-shape-corner-medium)',
            backgroundColor: 'var(--md-sys-color-surface-container-highest)',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <span className="md-label-large">
            Daily: {currentDayCalories.toLocaleString()} → {nextCal.toLocaleString()} kcal
          </span>
          <span className="md-label-large" style={{ color: 'var(--md-sys-color-primary)' }}>
            Protein: {currentDayProtein} → {nextProt} g
          </span>
        </div>

        <FilledButton type="submit" fullWidth disabled={!canSave}>
          {saving ? 'Saving...' : editingMeal ? 'Update Meal' : 'Save Meal'}
        </FilledButton>
      </form>
    </BottomSheet>
  );
};
