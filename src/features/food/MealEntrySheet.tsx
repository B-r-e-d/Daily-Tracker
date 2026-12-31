import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, ScanBarcode, Trash2, X } from 'lucide-react';
import { BottomSheet } from '../../components/m3/BottomSheet';
import { FilledButton, TonalButton } from '../../components/m3/Button';
import { Chip } from '../../components/m3/Chip';
import { Slider } from '../../components/m3/Slider';
import type { CommonMealGroup } from '../../domain/commonMeals';
import type { MealEntry, MealSlot } from '../../domain/types';
import { scanBarcodeNative } from '../../native/barcodeScanner';
import { triggerTap, triggerSuccess } from '../../native/feedback';
import {
  computeMacrosForGrams,
  lookupBarcode,
  saveCachedBarcode,
  type CachedBarcodeProduct,
} from '../../storage/barcodeCache';
import { CommonMealsPicker } from './CommonMealsPicker';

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

  // Barcode scan & live grams state
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scannedProduct, setScannedProduct] = useState<CachedBarcodeProduct | null>(null);
  const [scannedSource, setScannedSource] = useState<'cache' | 'network' | null>(null);
  const [gramsText, setGramsText] = useState('100');

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setScanError(null);
    setScannedProduct(null);
    setScannedSource(null);
    setGramsText('100');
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

  const hasContent = label.trim().length > 0 || Boolean(photoFile) || Boolean(existingPhotoId);
  const hasProtein = protein > 0 || proteinConfirmed;
  const canSave = hasContent && hasProtein && !saving;

  const baseCal = editingMeal ? currentDayCalories - editingMeal.calories : currentDayCalories;
  const baseProt = editingMeal ? currentDayProtein - editingMeal.protein : currentDayProtein;
  const nextCal = baseCal + calories;
  const nextProt = baseProt + protein;

  const handlePickCommonMeal = (group: CommonMealGroup) => {
    setLabel(group.label);
    setCalories(group.calories);
    setProtein(group.protein);
    setProteinConfirmed(true);
    setExistingPhotoId(undefined);
    setPhotoFile(null);
    setScannedProduct(null);
    setScanError(null);
  };

  const handlePhotoChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setPhotoFile(f);
      setExistingPhotoId(undefined);
    }
    e.target.value = '';
  };

  const handleScanBarcode = async () => {
    if (scanning) return;
    triggerTap();
    setScanError(null);
    setScanning(true);

    try {
      const scanRes = await scanBarcodeNative();
      if (!scanRes.barcode) {
        if (scanRes.reason === 'denied') {
          setScanError('Camera permission denied — allow camera access in settings to scan.');
        } else if (scanRes.reason === 'unavailable') {
          setScanError('Barcode scanner is available in the Android app — enter macros manually.');
        }
        return;
      }

      const lookup = await lookupBarcode(scanRes.barcode);
      if (!lookup) {
        setScanError(`Product ${scanRes.barcode} not found — enter macros manually.`);
        return;
      }

      const { product, source } = lookup;
      const initialGrams = product.lastGrams > 0 ? product.lastGrams : 100;
      const macros = computeMacrosForGrams(product, initialGrams);

      setScannedProduct(product);
      setScannedSource(source);
      setGramsText(String(initialGrams));
      setLabel(product.name);
      setCalories(macros.calories);
      setProtein(macros.protein);
      setProteinConfirmed(true);
      triggerSuccess();
    } catch {
      setScanError("You're offline and this barcode isn't cached yet — enter macros manually.");
    } finally {
      setScanning(false);
    }
  };

  const handleGramsChange = (raw: string) => {
    setGramsText(raw);
    if (!scannedProduct) return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const macros = computeMacrosForGrams(scannedProduct, parsed);
    setCalories(macros.calories);
    setProtein(macros.protein);
    setProteinConfirmed(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    try {
      if (scannedProduct) {
        const parsedGrams = Number(gramsText);
        if (Number.isFinite(parsedGrams) && parsedGrams > 0) {
          saveCachedBarcode({
            ...scannedProduct,
            lastGrams: Math.round(parsedGrams),
            updatedAt: new Date().toISOString(),
          });
        }
      }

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

  const calSliderMax = Math.max(1500, Math.ceil(calories / 100) * 100);
  const protSliderMax = Math.max(100, Math.ceil(protein / 10) * 10);

  return (
    <BottomSheet open={open} onClose={onClose} title={editingMeal ? 'Edit Meal' : 'Log Food'}>
      <form noValidate onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Slot Chips */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {SLOTS.map((s) => (
            <Chip key={s.id} selected={slot === s.id} onClick={() => setSlot(s.id)}>
              {s.label}
            </Chip>
          ))}
        </div>

        {/* Smart Common Meals Dropdown (Create mode only) */}
        {!editingMeal && recentMeals.length > 0 && (
          <CommonMealsPicker
            meals={recentMeals}
            activeSlot={slot}
            onSelect={handlePickCommonMeal}
          />
        )}

        {/* Meal name input */}
        <input
          type="text"
          placeholder="What did you eat?"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          style={{
            width: '100%',
            minHeight: 50,
            padding: '0 16px',
            borderRadius: 'var(--md-sys-shape-corner-medium)',
            border: '1px solid var(--md-sys-color-outline)',
            backgroundColor: 'var(--md-sys-color-surface)',
            color: 'var(--md-sys-color-on-surface)',
            fontSize: '1rem',
            boxSizing: 'border-box',
          }}
        />

        {/* Take photo | Upload | Scan barcode action row */}
        <div
          style={{
            display: 'flex',
            gap: 8,
            flexWrap: 'nowrap',
            overflowX: 'auto',
            scrollbarWidth: 'none',
          }}
        >
          <TonalButton
            type="button"
            icon={<Camera size={16} />}
            onClick={() => cameraInputRef.current?.click()}
            style={{
              flex: 1,
              minHeight: 40,
              padding: '0 12px',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              borderRadius: 'var(--md-sys-shape-corner-medium)',
            }}
          >
            Take photo
          </TonalButton>

          <TonalButton
            type="button"
            icon={<ImagePlus size={16} />}
            onClick={() => uploadInputRef.current?.click()}
            style={{
              flex: 1,
              minHeight: 40,
              padding: '0 12px',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              borderRadius: 'var(--md-sys-shape-corner-medium)',
            }}
          >
            Upload
          </TonalButton>

          <TonalButton
            type="button"
            icon={<ScanBarcode size={16} />}
            disabled={scanning}
            onClick={() => void handleScanBarcode()}
            style={{
              flex: 1,
              minHeight: 40,
              padding: '0 12px',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              borderRadius: 'var(--md-sys-shape-corner-medium)',
            }}
          >
            {scanning ? 'Scanning…' : 'Scan'}
          </TonalButton>

          {/* Camera input (forces rear camera on Android) */}
          <input
            ref={cameraInputRef}
            data-testid="meal-camera-input"
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: 'none' }}
            onChange={handlePhotoChosen}
          />
          {/* Gallery / file upload input (no capture attribute) */}
          <input
            ref={uploadInputRef}
            data-testid="meal-upload-input"
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handlePhotoChosen}
          />
        </div>

        {/* Inline barcode scan error */}
        {scanError && (
          <div
            role="status"
            className="md-label-medium"
            style={{
              padding: '10px 12px',
              borderRadius: 12,
              backgroundColor: 'var(--md-sys-color-error-container)',
              color: 'var(--md-sys-color-on-error-container)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <span>{scanError}</span>
            <button
              type="button"
              aria-label="Dismiss scan message"
              onClick={() => setScanError(null)}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'inherit',
                cursor: 'pointer',
                padding: 2,
                display: 'inline-flex',
                flexShrink: 0,
              }}
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Scanned barcode product + live editable grams box */}
        {scannedProduct && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 14,
              backgroundColor: 'var(--md-sys-color-surface-container-low)',
              border: '1px solid var(--md-sys-color-outline-variant)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                className="md-label-large"
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {scannedProduct.name}
              </div>
              <div
                className="md-label-medium"
                style={{
                  color: 'var(--md-sys-color-on-surface-variant)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {scannedProduct.kcalPer100g} kcal · {scannedProduct.proteinPer100g}g / 100g
                {scannedSource === 'cache' ? ' · Offline cache' : ''}
              </div>
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step={1}
                aria-label="Serving grams"
                value={gramsText}
                onChange={(e) => handleGramsChange(e.target.value)}
                style={{
                  width: 72,
                  minHeight: 38,
                  padding: '0 10px',
                  borderRadius: 10,
                  border: '1px solid var(--md-sys-color-outline)',
                  backgroundColor: 'var(--md-sys-color-surface)',
                  color: 'var(--md-sys-color-on-surface)',
                  textAlign: 'right',
                  fontSize: '0.95rem',
                  fontVariantNumeric: 'tabular-nums',
                }}
              />
              <span className="md-label-large" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                g
              </span>
            </div>
          </div>
        )}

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
          max={calSliderMax}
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
            max={protSliderMax}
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
                style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                Set 0g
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
